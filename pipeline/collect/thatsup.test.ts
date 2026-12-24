import { beforeEach, describe, expect, it, vi } from "vitest";
import { collectThatsup } from "./thatsup.js";

const { fetchWithRetry } = vi.hoisted(() => ({ fetchWithRetry: vi.fn() }));
vi.mock("../utils/fetch.js", () => ({ fetchWithRetry, sleep: async () => {} }));
vi.spyOn(console, "log").mockImplementation(() => {});

type Venue = { id: string; rating: number | null; closed?: boolean };

/** A listing page as thatsup.se served it on 2026-12-24 */
function listingPage(venues: Venue[]): string {
  const link = (v: Venue) => `https://thatsup.se/stockholm/bar/${v.id}`;
  const graph = [
    {
      "@type": "ItemList",
      itemListElement: venues.map((v) => ({ item: { "@id": link(v) } })),
    },
    ...venues.map((v) => ({
      "@id": link(v),
      "@type": "BarOrPub",
      name: v.id,
      url: link(v),
      address: { streetAddress: "Gatan 1", addressLocality: "Stockholm" },
    })),
  ];
  const map = {
    data: venues.map((v) => ({
      permalink: link(v),
      rating: v.rating,
      reviewCount: 10,
      latitude: 59.3,
      longitude: 18.1,
      closed: v.closed ?? false,
    })),
  };
  const attribute = JSON.stringify(map).replaceAll('"', "&quot;");
  return `<script type="application/ld+json">${JSON.stringify({ "@graph": graph })}</script>
    <place-explorer :rendered-data="${attribute}"></place-explorer>`;
}

const many = (from: number, count: number): Venue[] =>
  Array.from({ length: count }, (_, i) => ({ id: `v${from + i}`, rating: 4 }));

/** Pages of the one listing that exists, Stockholm bars. Others are 404. */
let pages: string[];
let brokenCity: string | undefined;

beforeEach(() => {
  pages = [];
  brokenCity = undefined;
  fetchWithRetry.mockImplementation(async (url: string) => {
    if (brokenCity && url.includes(`/${brokenCity}/`)) throw new Error("HTTP 500");
    const page = Number(new URL(url).searchParams.get("page"));
    const html = url.includes("/stockholm/explore/bar?")
      ? pages[Math.max(page, 1) - 1] // page 0 repeats page 1
      : undefined;
    return new Response(html ?? "", { status: html ? 200 : 404 });
  });
});

const collect = () => collectThatsup({ previous: [], force: false });

describe("collectThatsup", () => {
  it("reads ratings and coordinates from the map data", async () => {
    pages = [
      listingPage([
        { id: "folii", rating: 4.7 },
        { id: "unrated", rating: null },
        { id: "gone", rating: 4, closed: true },
      ]),
    ];
    const { articles } = await collect();
    expect(articles).toHaveLength(1);
    expect(articles[0]).toMatchObject({
      url: "https://thatsup.se/stockholm/bar/folii/",
      venueType: "bar",
      score: 4.7,
      reviewCount: 10,
      lat: 59.3,
    });
  });

  it("reads every page of a listing", async () => {
    pages = [listingPage(many(0, 100)), listingPage(many(100, 30))];
    expect((await collect()).articles).toHaveLength(130);
  });

  it("keeps earlier entries when a listing fails", async () => {
    pages = [listingPage(many(0, 5))];
    const { articles: previous } = await collect();

    pages = [listingPage(many(0, 4))];
    brokenCity = "malmo";
    const { articles, warnings } = await collectThatsup({ previous, force: false });
    expect(articles).toHaveLength(5);
    expect(warnings?.[0]).toContain("malmo/bar");
  });
});
