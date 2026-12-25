import { describe, expect, it } from "vitest";
import { toSummary, toVenue, type VenueRow } from "./rows";

const source = (name: string, more: Partial<NonNullable<VenueRow["sources"]>[number]> = {}) => ({
  source: name,
  url: `https://example.com/${name}`,
  rating: null,
  excerpt: null,
  published_at: null,
  ...more,
});

const row: VenueRow = {
  slug: "testkrogen-stockholm",
  name: "Testkrogen",
  address: "Testgatan 1",
  city: "Stockholm",
  price_range: null,
  cuisine: "Bistro",
  hours: [],
  lat: 59.3456789123,
  lng: 18.1,
  google_rating: 4.5,
  score: 90,
  rank_national: 7,
  rank_region: null,
  critic_score: 89.96,
  critic_rank_national: 5,
  critic_rank_region: null,
  people_score: null,
  people_rank_national: null,
  people_rank_region: null,
  metro_region: "stockholm",
  opened_on: null,
  trending: false,
  category: "restaurant",
  phone: null,
  website: "https://example.com",
  google_rating_count: 10,
  google_maps_uri: "https://maps.example.com",
  sources: [
    source("whiteguide-review", { rating: { classification: "Mästarklass" }, excerpt: "Vit" }),
    source("whiteguide-news"),
    source("svd-review", {
      rating: { score: 4 },
      excerpt: "Svensk",
      published_at: "2024-05-01T10:00:00+00:00",
    }),
    source("michelin", { rating: { score: 1, distinction: "1_star" } }),
    source("thatsup", { rating: { score: 4.2, reviewCount: 7 } }),
  ],
};

describe("toVenue", () => {
  const venue = toVenue(row);

  it("translates ratings from every source", () => {
    expect(venue.ratings).toEqual({
      google: 4.5,
      whiteguide: "master_class",
      svd: 4,
      michelin: "1_star",
      thatsup: 4.2,
    });
    expect(venue.thatsupReviewCount).toBe(7);
  });

  it("links to the review rather than the news article", () => {
    expect(venue.links.whiteguide).toBe("https://example.com/whiteguide-review");
    expect(venue.links.google).toBe("https://maps.example.com");
  });

  it("puts newspaper quotes first and dates only those", () => {
    expect(venue.quotes).toEqual([
      { source: "svd", text: "Svensk", url: "https://example.com/svd-review", year: 2024 },
      { source: "whiteguide", text: "Vit", url: "https://example.com/whiteguide-review" },
    ]);
  });

  it("keeps the score of the side that rated it", () => {
    expect(venue.critics).toEqual({ score: 90, rank: 5 });
    expect(venue.total).toEqual({ score: 90, rank: 7 });
  });

  it("leaves out empty fields", () => {
    for (const field of ["priceRange", "hours", "phone", "people", "openedOn", "trending"]) {
      expect(field in venue).toBe(false);
    }
  });
});

describe("toSummary", () => {
  it("shows a new place without a score", () => {
    const isNew = { score: 0, rank_national: null, critic_score: null, critic_rank_national: null, opened_on: "2026-12-18", trending: true };
    const summary = toSummary({ ...row, ...isNew, ratings: null });
    expect(summary).toMatchObject({ openedOn: "2026-12-18", trending: true });
    expect(summary.total).toBeUndefined();
  });

  it("has ratings but no detail-only fields", () => {
    const summary = toSummary({ ...row, ratings: { "svd-review": { score: 4 } } });
    expect(summary).toMatchObject({ id: row.slug, lat: 59.345679, ratings: { google: 4.5, svd: 4 } });
    for (const field of ["links", "website", "quotes"]) expect(field in summary).toBe(false);
  });
});
