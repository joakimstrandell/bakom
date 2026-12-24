import { describe, expect, it } from "vitest";
import type { Article } from "../types.js";
import { compareArticles, findSuspiciousDrops } from "./guard.js";

const venues = (count: number, fields: Partial<Article> = {}, from = 0) =>
  Array.from(
    { length: count },
    (_, i): Article => ({
      id: `${from + i}`,
      sourceId: "test",
      url: `https://example.com/${from + i}`,
      title: "",
      publishedAt: "",
      contentType: "review",
      bodyText: "",
      venueName: "",
      collectedAt: "",
      ...fields,
    })
  );

describe("findSuspiciousDrops", () => {
  it("accepts normal change", () => {
    expect(findSuspiciousDrops(venues(1000), venues(970))).toEqual([]);
    expect(findSuspiciousDrops([], venues(5))).toEqual([]);
  });

  it("allows small sources to shrink, but not to nothing", () => {
    expect(findSuspiciousDrops(venues(10), venues(7))).toEqual([]);
    expect(findSuspiciousDrops(venues(10), [])).toHaveLength(1);
  });

  // March 2026: Michelin changed its icons and 35 of 46 awards were lost,
  // while the number of restaurants stayed the same
  it("notices ratings that vanish while the entries remain", () => {
    const before = [...venues(46, { score: 1 }), ...venues(75, { score: 0 }, 46)];
    const after = [...venues(11, { score: 1 }), ...venues(110, { score: 0 }, 11)];
    expect(findSuspiciousDrops(before, after)).toEqual([
      "entries with a rating fell from 46 to 11",
    ]);
  });

  it("notices one venue type disappearing from a large source", () => {
    const before = [
      ...venues(950, { venueType: "restaurant" }),
      ...venues(50, { venueType: "hotel" }, 950),
    ];
    expect(findSuspiciousDrops(before, before.slice(0, 950))).toEqual([
      "hotel entries fell from 50 to 0",
    ]);
  });

  it("notices entries being replaced", () => {
    expect(findSuspiciousDrops(venues(100), venues(100, {}, 50))).toEqual([
      "50 of 100 known entries are missing",
    ]);
  });
});

it("compareArticles counts what changed", () => {
  const before = venues(10, { score: 3 });
  const after = [...venues(8, { score: 3 }), ...venues(1, { score: 5 }, 20)];
  after[0] = { ...after[0], score: 4 };
  expect(compareArticles(before, after)).toEqual({
    added: 1,
    removed: 2,
    ratingChanged: 1,
  });
});
