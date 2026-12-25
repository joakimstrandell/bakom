import { describe, expect, it } from "vitest";
import { toSitemap } from "./sitemap";

describe("toSitemap", () => {
  it("lists the category pages and every venue", () => {
    const xml = toSitemap({
      restaurants: [{ id: "krogen" }],
      bars: [{ id: "a&b" }],
      fika: [],
      hotels: [],
    });
    expect([...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1])).toEqual([
      "https://bakom.se/",
      "https://bakom.se/r/krogen",
      "https://bakom.se/b",
      "https://bakom.se/b/a%26b",
      "https://bakom.se/f",
      "https://bakom.se/h",
    ]);
  });
});
