import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Venue } from "../merge/venue.js";
import type { EnrichedVenue } from "../refine/google.js";
import type { Article } from "../types.js";
import { migrate, type Db } from "./client.js";
import { assignVenueIds, publish, type PipelineData } from "./publish.js";
import { pull } from "./pull.js";

const DAY_MS = 24 * 60 * 60 * 1000;

function article(id: string): Article {
  return {
    id,
    sourceId: "svd-review",
    url: `https://example.com/${id}`,
    title: id,
    publishedAt: "2026-01-01T00:00:00.000Z",
    contentType: "review",
    bodyText: "Text",
    venueName: id,
    cuisine: ["Pizza"],
    collectedAt: "2026-01-02T00:00:00.000Z",
  };
}

function venue(slug: string, extra: Partial<EnrichedVenue> = {}): EnrichedVenue {
  return {
    id: slug,
    name: slug,
    address: "Gatan 1",
    city: "Stockholm",
    venueType: "restaurant",
    lat: 59.3,
    lng: 18.1,
    priceRange: "",
    ratings: { svd: { score: 5, scale: [1, 6] } },
    sources: [
      {
        sourceId: "svd-review",
        url: "https://example.com",
        articleIds: [`article-${slug}`],
        contentType: "review",
      },
    ],
    sourceCount: 1,
    mergedAt: "2026-01-02T00:00:00.000Z",
    googlePlaceId: `place-${slug}`,
    googleRating: 1,
    googleRatingCount: 500,
    metroRegion: "stockholm",
    category: "restaurant",
    ...extra,
  };
}

function pipelineData(venues: EnrichedVenue[]): PipelineData {
  const merged: Venue[] = venues.map((v) => ({ ...v, lat: 59, lng: 18 }));
  return {
    articles: { "svd-review": venues.map((v) => article(`article-${v.id}`)) },
    lookups: { a: { googlePlaceId: null, queriedAt: "2026-01-02T00:00:00.000Z" } },
    knownMerges: [{ googlePlaceId: "p", canonicalName: "A", aliases: ["B, C", 'D "E"'] }],
    merged,
    refined: venues,
  };
}

describe("publish", () => {
  let db: Db;

  beforeAll(async () => {
    db = new PGlite();
    await migrate(db);
  });

  beforeEach(() =>
    db.exec(
      "truncate pipeline.articles, pipeline.google_lookups, pipeline.known_merges, venues cascade"
    )
  );

  it("applies each migration once", async () => {
    expect(await migrate(db)).toEqual([]);
  });

  it("restores the same articles, lookups and merges it was given", async () => {
    const data = pipelineData([venue("b"), venue("a")]);
    await publish(db, data);
    const pulled = await pull(db);
    expect(pulled.articles).toEqual(data.articles);
    expect(pulled.lookups).toEqual(data.lookups);
    expect(pulled.knownMerges).toEqual(data.knownMerges);
    expect(pulled.venues.map((v) => v.id)).toEqual(["a", "b"]);
  });

  it("scores without the Google rating", async () => {
    await publish(db, pipelineData([venue("a")]));
    const { rows } = await db.query("select score from venues");
    // SvD 5 of 6, scaled to the 75 ceiling for venues without a prestige source.
    expect(rows[0].score).toBe(63);
  });

  it("stores Google coordinates only while they are fresh", async () => {
    const checked = (days: number) => new Date(Date.now() - days * DAY_MS).toISOString();
    await publish(
      db,
      pipelineData([
        venue("fresh", { googleCheckedAt: checked(29) }),
        venue("old", { googleCheckedAt: checked(31) }),
        venue("unknown"),
      ])
    );
    const { rows } = await db.query("select slug, lat, google_lat from venues order by slug");
    expect(rows).toEqual([
      { slug: "fresh", lat: 59, google_lat: 59.3 },
      { slug: "old", lat: 59, google_lat: null },
      { slug: "unknown", lat: 59, google_lat: null },
    ]);
  });

  it("keeps a venue's ID when its slug changes, even if two swap", async () => {
    await publish(db, pipelineData([venue("a"), venue("b")]));
    const before = await db.query(
      "select id, google_place_id from venues order by google_place_id"
    );
    await publish(
      db,
      pipelineData([
        venue("b", { googlePlaceId: "place-a" }),
        venue("a", { googlePlaceId: "place-b" }),
      ])
    );
    const after = await db.query("select id, google_place_id from venues order by google_place_id");
    expect(after.rows).toEqual(before.rows);
  });

  it("marks missing venues as removed and restores them when they return", async () => {
    const removed = async () =>
      (await db.query("select slug from venues where removed_at is not null")).rows;
    await publish(db, pipelineData([venue("a"), venue("b")]));
    await publish(db, pipelineData([venue("a")]), { force: true });
    expect(await removed()).toEqual([{ slug: "b" }]);
    await publish(db, pipelineData([venue("a"), venue("b")]));
    expect(await removed()).toEqual([]);
  });

  it("publishes nothing when the data shrinks suddenly", async () => {
    await publish(db, pipelineData([venue("a"), venue("b")]));
    await expect(publish(db, pipelineData([venue("c")]))).rejects.toThrow("would drop from 2 to 1");
    const { rows } = await db.query("select slug from venues order by slug");
    expect(rows).toEqual([{ slug: "a" }, { slug: "b" }]);
  });
});

describe("assignVenueIds", () => {
  it("prefers the place ID over the slug", () => {
    const ids = assignVenueIds(
      [
        { slug: "x", google_place_id: "p2" },
        { slug: "y", google_place_id: "p1" },
      ],
      [{ id: "id-1", slug: "x", google_place_id: "p1" }]
    );
    expect(ids.get("y")).toBe("id-1");
    expect(ids.get("x")).not.toBe("id-1");
  });
});
