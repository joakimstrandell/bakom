import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Article } from "../types.js";
import { formatReport, runCollectors, type RunOptions } from "./run.js";
import type { Collector } from "./types.js";

function articles(source: string, count: number): Article[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `${source}-${i}`,
    sourceId: source,
    url: `https://example.com/${source}/${i}`,
    title: `Venue ${i}`,
    publishedAt: "",
    contentType: "review",
    bodyText: "",
    venueName: `Venue ${i}`,
    score: 4,
    collectedAt: new Date().toISOString(),
  }));
}

describe("runCollectors", () => {
  let store: Record<string, Article[]>;
  const save = vi.fn((id: string, data: Article[]) => {
    store[id] = data;
  });

  const run = (collectors: Record<string, Collector>, options: Partial<RunOptions> = {}) =>
    runCollectors({
      sourceIds: Object.keys(collectors),
      collectors,
      load: (id) => store[id] ?? null,
      save,
      ...options,
    });

  const good =
    (id: string, count = 100): Collector =>
    async () => ({ articles: articles(id, count) });

  beforeEach(() => {
    store = { a: articles("a", 100), b: articles("b", 100), c: articles("c", 100) };
    save.mockClear();
  });
  afterEach(() => vi.useRealTimers());

  it("finishes when one source fails, keeps its data and reports it", async () => {
    const before = store.b;
    const report = await run({
      a: good("a", 101),
      b: async () => {
        throw new Error("site is down");
      },
      c: good("c", 102),
    });

    expect(report.sources.map((s) => s.status)).toEqual(["updated", "failed", "updated"]);
    expect(store.b).toBe(before);
    expect(store.a).toHaveLength(101);
    expect(store.c).toHaveLength(102);
    expect(formatReport(report.sources)).toContain("site is down");
  });

  it("keeps good data when the new data looks broken", async () => {
    const report = await run({ a: good("a", 60), b: good("b", 0) });
    expect(report.sources.map((s) => s.status)).toEqual(["rejected", "rejected"]);
    expect(report.sources[0].reason).toContain("entries fell from 100 to 60");
    expect(save).not.toHaveBeenCalled();
  });

  it("saves a drop that a person accepted, but never an empty result", async () => {
    const report = await run({ a: good("a", 60), b: good("b", 0) }, { acceptDrop: ["a", "b"] });
    expect(report.sources.map((s) => s.status)).toEqual(["updated", "rejected"]);
    expect(store.a).toHaveLength(60);
  });

  it("doesn't contact a skipped source", async () => {
    const collector = vi.fn(good("a"));
    const report = await run({ a: collector }, { skip: { a: "not allowed" } });
    expect(collector).not.toHaveBeenCalled();
    expect(report.sources[0]).toMatchObject({
      status: "not_refreshed",
      entries: 100,
      reason: "not allowed",
    });
  });

  it("isolates a source whose stored file can't be read", async () => {
    const report = await run(
      { a: good("a"), b: good("b") },
      {
        load: (id) => {
          if (id === "a") throw new SyntaxError("Unexpected end of JSON input");
          return store[id];
        },
      }
    );
    expect(report.sources.map((s) => s.status)).toEqual(["failed", "updated"]);
  });

  it("isn't fooled by a collector that changes the previous data in place", async () => {
    const report = await run({
      a: async ({ previous }) => {
        previous.length = 50;
        return { articles: previous };
      },
    });
    expect(report.sources[0].status).toBe("rejected");
  });

  it("moves on from a source that hangs", async () => {
    const report = await run({ a: () => new Promise(() => {}), b: good("b") }, { timeLimitMs: 20 });
    expect(report.sources.map((s) => s.status)).toEqual(["failed", "updated"]);
  });

  it("remembers the last success and warns when data gets old", async () => {
    vi.useFakeTimers({ now: new Date("2026-05-01"), toFake: ["Date"] });
    const first = await run({ a: good("a"), b: good("b") });
    vi.setSystemTime(new Date("2026-06-15"));
    const second = await run(
      {
        a: async ({ previous }) => ({
          articles: previous,
          notRefreshed: "needs a browser",
        }),
        b: good("b"),
      },
      { previousReport: first, sourceIds: ["a"] }
    );

    expect(second.sources[0]).toMatchObject({
      id: "a",
      status: "not_refreshed",
      lastSuccessAt: "2026-05-01T00:00:00.000Z",
      warnings: ["data is 45 days old"],
    });
    // b wasn't part of the second run
    expect(second.sources[1]).toEqual(first.sources[1]);
  });
});
