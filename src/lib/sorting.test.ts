import { describe, expect, it } from "vitest";
import type { VenueSummary } from "../types";
import { listedByScore, rankByScore, shownScore, type ScoreKind } from "./sorting";

const venue = (id: string, scores: Pick<VenueSummary, ScoreKind>) =>
  ({ id, name: id, ratings: {}, ...scores }) as VenueSummary;

const venues = [
  venue("new", {}),
  venue("pizza", { total: { score: 87, rank: 2 }, people: { score: 87, rank: 1 } }),
  venue("fine", {
    total: { score: 91, rank: 1 },
    critics: { score: 98, rank: 1 },
    people: { score: 84, rank: 2 },
  }),
];

describe("rankByScore", () => {
  it("shows the chosen score, best first, unrated last", () => {
    const ranked = (kind: ScoreKind) => rankByScore(venues, kind).map((v) => [v.id, v.score]);
    expect(ranked("total")).toEqual([
      ["fine", 91],
      ["pizza", 87],
      ["new", undefined],
    ]);
    expect(ranked("people")).toEqual([
      ["pizza", 87],
      ["fine", 84],
      ["new", undefined],
    ]);
  });
});

describe("listedByScore", () => {
  const listed = (kind: ScoreKind) => listedByScore(rankByScore(venues, kind), kind);

  it("leaves out places that critics haven't rated", () => {
    expect(listed("critics").map((v) => v.id)).toEqual(["fine"]);
  });

  it("keeps new places without votes otherwise", () => {
    expect(listed("total")).toHaveLength(3);
    expect(listed("people")).toHaveLength(3);
  });
});

describe("shownScore", () => {
  it("is the combined score when sorting by something else", () => {
    expect(shownScore("distance")).toBe("total");
    expect(shownScore("critics")).toBe("critics");
  });
});
