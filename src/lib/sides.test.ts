import { describe, expect, it } from "vitest";
import type { VenueSummary } from "../types";
import { listedBySide, rankBySide } from "./sides";

const venue = (id: string, scores: Pick<VenueSummary, "critics" | "people">) =>
  ({ id, name: id, ratings: {}, ...scores }) as VenueSummary;

const venues = [
  venue("new", {}),
  venue("fine", { critics: { score: 95, rank: 1 }, people: { score: 80, rank: 2 } }),
  venue("pizza", { people: { score: 87, rank: 1, rankRegion: 1 } }),
];

describe("rankBySide", () => {
  it("shows the chosen side's score, best first, unrated last", () => {
    expect(rankBySide(venues, "people").map((v) => [v.id, v.score])).toEqual([
      ["pizza", 87],
      ["fine", 80],
      ["new", undefined],
    ]);
    expect(rankBySide(venues, "critics")[0]).toMatchObject({ id: "fine", score: 95, rank: 1 });
  });
});

describe("listedBySide", () => {
  const listed = (side: "people" | "critics") =>
    listedBySide(rankBySide(venues, side), side).map((v) => v.id);

  it("leaves out places that critics haven't rated", () => {
    expect(listed("critics")).toEqual(["fine"]);
  });

  it("keeps new places without votes in the people's list", () => {
    expect(listed("people")).toEqual(["pizza", "fine", "new"]);
  });
});
