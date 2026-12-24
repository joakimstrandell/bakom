/** Turns pipeline output into database rows. @see docs/pipeline.md */

import type { Article } from "../types.js";
import type { Venue, VenueQuote } from "../merge/venue.js";
import type { EnrichedVenue } from "../refine/google.js";
import { scoreVenues } from "../score/score.js";

/** Google allows its coordinates to be kept for 30 days. */
const GOOGLE_COORDINATES_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export type VenueRecord = {
  slug: string;
  google_place_id: string | null;
  name: string;
  address: string;
  city: string;
  venue_type: string;
  category: string;
  metro_region: string;
  price_range: string | null;
  cuisines: string[];
  lat: number | null;
  lng: number | null;
  google_lat: number | null;
  google_lng: number | null;
  google_checked_at: string | null;
  score: number;
  score_raw: number;
  rank_national: number | null;
  rank_region: number | null;
};

export type VenueSourceRecord = {
  slug: string;
  source: string;
  url: string;
  content_type: string;
  published_at: string | null;
  article_ids: string[];
  rating: unknown;
  rating_normalized: number | null;
  excerpt: string | null;
};

/** "svd-review" → "svd", matching the keys in VenueRatings. */
function sourceKey(sourceId: string): string {
  return sourceId.replace(/-(review|news)$/, "");
}

/**
 * Build the rows to publish.
 *
 * Google's terms only allow place IDs and, for 30 days, coordinates to be
 * stored. So city and coordinates come from the merge output, which predates
 * the Google step, and the score is computed without the Google rating.
 */
export function buildVenueRecords(
  merged: Venue[],
  refined: EnrichedVenue[],
  articles: Article[],
  now = new Date()
): { venues: VenueRecord[]; sources: VenueSourceRecord[] } {
  const mergedById = new Map(merged.map((v) => [v.id, v]));
  // White Guide's cuisine field is a mix of amenities ("uteservering"), so skip it.
  const cuisineByArticle = new Map(
    articles.filter((a) => a.sourceId !== "whiteguide-review").map((a) => [a.id, a.cuisine ?? []])
  );

  const venues: VenueRecord[] = [];
  const sources: VenueSourceRecord[] = [];

  for (const v of scoreVenues(refined, { includeGoogle: false })) {
    const own = mergedById.get(v.id);
    if (!own) throw new Error(`Venue ${v.id} is refined but missing from the merge output.`);

    const checkedAt = v.googleCheckedAt ?? null;
    const googleIsFresh =
      checkedAt !== null &&
      now.getTime() - new Date(checkedAt).getTime() < GOOGLE_COORDINATES_MAX_AGE_MS;

    const cuisines = new Set(
      v.sources.flatMap((s) => s.articleIds.flatMap((id) => cuisineByArticle.get(id) ?? []))
    );

    venues.push({
      slug: v.id,
      google_place_id: v.googlePlaceId ?? null,
      name: v.name,
      address: v.address,
      city: own.city,
      venue_type: v.venueType,
      category: v.category ?? "restaurant",
      metro_region: v.metroRegion ?? "sweden",
      price_range: v.priceRange || null,
      cuisines: [...cuisines],
      lat: own.lat,
      lng: own.lng,
      google_lat: googleIsFresh ? v.lat : null,
      google_lng: googleIsFresh ? v.lng : null,
      google_checked_at: checkedAt,
      score: v.bakomScore,
      score_raw: v.bakomScoreRaw,
      rank_national: v.rankNational || null,
      rank_region: v.rankRegion,
    });

    for (const s of v.sources) {
      const key = sourceKey(s.sourceId);
      const quote = v.quotes?.find((q) => q.sourceId === s.sourceId) as
        | (VenueQuote & { excerpt?: string })
        | undefined;
      sources.push({
        slug: v.id,
        source: s.sourceId,
        url: s.url,
        content_type: s.contentType,
        published_at: s.publishedAt ?? null,
        article_ids: s.articleIds,
        rating: (v.ratings as Record<string, unknown>)[key] ?? null,
        rating_normalized: v.normalizedRatings[key] ?? null,
        excerpt: quote?.excerpt ?? null,
      });
    }
  }

  return { venues, sources };
}
