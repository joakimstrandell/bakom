import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Article } from "../types.js";
import { collectKrogguiden } from "./krogguiden.js";

const { fetchWithRetry } = vi.hoisted(() => ({ fetchWithRetry: vi.fn() }));
vi.mock("../utils/fetch.js", () => ({ fetchWithRetry, sleep: async () => {} }));
vi.spyOn(console, "log").mockImplementation(() => {});

const BASE = "https://www.krogguiden.se/restauranger/view/";
const DAY = 24 * 60 * 60 * 1000;
const START = Date.parse("2026-01-01");

/** What the fake site serves: a rating, or how the page fails */
type Page = number | "404" | "redirect" | "renamed" | "closed" | "blank" | "error";
let pages: Map<string, Page>;
let listing: string[];
let read: string[];

function known(count: number): Article[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `${i}`,
    sourceId: "krogguiden",
    url: `${BASE}r${i}`,
    title: `R${i}`,
    publishedAt: "",
    contentType: "review",
    bodyText: "",
    venueName: `R${i}`,
    venueAddress: "Gatan 1",
    score: 3,
    // r0 was checked longest ago
    collectedAt: new Date(START + i * DAY).toISOString(),
  }));
}

beforeEach(() => {
  pages = new Map(known(200).map((_, i) => [`r${i}`, 3]));
  listing = [...pages.keys()];
  read = [];

  fetchWithRetry.mockImplementation(async (url: string) => {
    if (url.includes("/search?")) {
      const links = listing.map((s) => `<a href="/restauranger/view/${s}">x</a>`);
      return new Response(links.join(""));
    }

    const slug = url.slice(BASE.length);
    read.push(slug);
    const page = pages.get(slug) ?? "404";
    if (page === "error") throw new Error("HTTP 500");
    if (page === "404") return new Response("", { status: 404 });
    if (page === "blank") return new Response("<html></html>");
    if (page === "redirect") {
      const res = new Response("<html></html>");
      Object.defineProperty(res, "url", { value: "https://www.krogguiden.se/" });
      Object.defineProperty(res, "redirected", { value: true });
      return res;
    }
    // Closed restaurants keep their page, with a notice on it
    const notice = page === "closed" ? "Restaurangen är permanent stängd." : "";
    const rating = typeof page === "number" ? page : 3;
    const data = {
      "@graph": [
        {
          "@type": "Restaurant",
          name: slug.toUpperCase(),
          address: { streetAddress: "Gatan 1", addressLocality: "Stockholm" },
        },
        { "@type": "AggregateRating", ratingValue: String(rating) },
      ],
    };
    const res = new Response(
      `<script type="application/ld+json">${JSON.stringify(data)}</script>${notice}`
    );
    if (page === "renamed") {
      Object.defineProperty(res, "url", { value: `${BASE}${slug}-new` });
      Object.defineProperty(res, "redirected", { value: true });
    }
    return res;
  });
});

const collect = (previous = known(200)) => collectKrogguiden({ previous, force: false });
const find = (articles: Article[], slug: string) => articles.find((a) => a.url === BASE + slug);

describe("collectKrogguiden", () => {
  it("re-checks the 45 oldest entries and picks up new ratings", async () => {
    pages.set("r5", 4.5);
    pages.set("r60", 4.5);
    const { articles } = await collect();

    expect(read).toHaveLength(45);
    expect(find(articles, "r5")?.score).toBe(4.5);
    expect(find(articles, "r60")?.score).toBe(3); // its turn comes next run

    const second = await collect(articles);
    expect(find(second.articles, "r60")?.score).toBe(4.5);
  });

  it("removes entries whose page is gone", async () => {
    pages.set("r1", "404");
    pages.set("r2", "redirect");
    const { articles, warnings } = await collect();
    expect(articles).toHaveLength(198);
    expect(warnings).toEqual(["removed as closed: R1, R2"]);
  });

  it("removes restaurants that say they have closed", async () => {
    for (let i = 0; i < 12; i++) pages.set(`r${i}`, "closed");
    const { articles } = await collect();
    expect(articles).toHaveLength(188);
  });

  it("follows a restaurant to its new address", async () => {
    pages.set("r1", "renamed");
    const { articles } = await collect();
    expect(articles).toHaveLength(200);
    expect(find(articles, "r1")).toBeUndefined();
    expect(find(articles, "r1-new")).toBeDefined();
  });

  it("checks entries that left the listing first", async () => {
    listing = listing.filter((s) => s !== "r199");
    pages.set("r199", "blank");
    const { articles } = await collect();
    expect(find(articles, "r199")).toBeUndefined();
  });

  it("keeps an entry when only one sign points to it being closed", async () => {
    pages.set("r1", "blank"); // still listed
    pages.set("r2", "error");
    listing = listing.filter((s) => s !== "r3"); // page still works
    const { articles } = await collect();
    expect(articles).toHaveLength(200);
  });

  it("doesn't trust a short listing", async () => {
    listing = listing.slice(0, 50);
    pages.set("r199", "blank");
    const { articles, warnings } = await collect();
    expect(articles).toHaveLength(200);
    expect(warnings?.[0]).toContain("listing was incomplete");
  });

  it("accepts many closures when the listing agrees", async () => {
    listing = listing.slice(15);
    for (let i = 0; i < 15; i++) pages.set(`r${i}`, "404");
    const { articles } = await collect();
    expect(articles).toHaveLength(185);
  });

  it("fails when many listed pages disappear at once", async () => {
    for (let i = 0; i < 30; i++) pages.set(`r${i}`, "404");
    await expect(collect()).rejects.toThrow("30 of 45 known pages");
  });

  it("fails when the listing is empty", async () => {
    listing = [];
    await expect(collect()).rejects.toThrow("listed no restaurants");
  });

  it("adds new entries", async () => {
    listing.push("new");
    pages.set("new", 5);
    const { articles } = await collect();
    expect(find(articles, "new")?.score).toBe(5);
  });

  it("gets to every new entry even if some never have data", async () => {
    vi.useFakeTimers({ now: START, toFake: ["Date"] });
    const added = Array.from({ length: 40 }, (_, i) => `n${i}`);
    listing.push(...added);
    for (const [i, slug] of added.entries()) {
      pages.set(slug, i < 30 ? "blank" : 4);
    }

    let articles = known(200);
    for (let day = 0; day < 4; day++) {
      vi.setSystemTime(START + day * DAY);
      ({ articles } = await collect(articles));
    }
    vi.useRealTimers();
    expect(articles).toHaveLength(210);
  });
});
