/** Turns pipeline output into database rows. @see docs/pipeline.md */

import type { VenueQuote } from "../merge/venue.js";
import { CUISINE_MAP } from "../optimize/optimize.js";
import type { EnrichedVenue, PipelineHoursEntry } from "../refine/google.js";
import { scoreVenues } from "../score/score.js";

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
  cuisine: string | null;
  lat: number | null;
  lng: number | null;
  phone: string | null;
  website: string | null;
  hours: PipelineHoursEntry[] | null;
  google_rating: number | null;
  google_rating_count: number | null;
  google_maps_uri: string | null;
  google_primary_type: string | null;
  business_status: string | null;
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

/** Build the rows to publish, scored and ranked. */
export function buildVenueRecords(refined: EnrichedVenue[]): {
  venues: VenueRecord[];
  sources: VenueSourceRecord[];
} {
  const venues: VenueRecord[] = [];
  const sources: VenueSourceRecord[] = [];

  for (const v of scoreVenues(refined)) {
    venues.push({
      slug: v.id,
      google_place_id: v.googlePlaceId ?? null,
      name: v.name,
      address: v.address,
      city: v.city,
      venue_type: v.venueType,
      category: v.category ?? "restaurant",
      metro_region: v.metroRegion ?? "sweden",
      price_range: v.priceRange || null,
      cuisine: CUISINE_MAP[v.googlePrimaryType ?? ""] ?? null,
      lat: v.lat,
      lng: v.lng,
      phone: v.phone ?? null,
      website: v.website ?? null,
      hours: v.hours ?? null,
      google_rating: v.googleRating ?? null,
      google_rating_count: v.googleRatingCount ?? null,
      google_maps_uri: v.googleMapsUri ?? null,
      google_primary_type: v.googlePrimaryType ?? null,
      business_status: v.businessStatus ?? null,
      google_checked_at: v.googleCheckedAt ?? null,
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
