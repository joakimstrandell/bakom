/** Pull — rebuild the pipeline's input from the database. @see docs/pipeline.md */

import type { Article } from "../types.js";
import type { EnrichedVenue, GoogleLookupCache, KnownMerge } from "../refine/google.js";
import type { Db } from "./client.js";

/** The parts of an EnrichedVenue the refine step carries over from a previous run. */
export type KnownVenue = Pick<
  EnrichedVenue,
  | "id"
  | "city"
  | "lat"
  | "lng"
  | "phone"
  | "website"
  | "hours"
  | "googlePlaceId"
  | "googleRating"
  | "googleRatingCount"
  | "googleMapsUri"
  | "googlePrimaryType"
  | "businessStatus"
  | "googleCheckedAt"
> & { quotes: { sourceId: string; excerpt: string }[] };

export type PulledData = {
  articles: Record<string, Article[]>;
  lookups: GoogleLookupCache;
  knownMerges: KnownMerge[];
  venues: KnownVenue[];
};

export async function pull(db: Db): Promise<PulledData> {
  const articleRows = await db.query<{ source_id: string; data: Article }>(
    "select source_id, data from pipeline.articles order by source_id, position"
  );
  const articles: Record<string, Article[]> = {};
  for (const r of articleRows.rows) (articles[r.source_id] ??= []).push(r.data);

  const lookupRows = await db.query<{
    slug: string;
    google_place_id: string | null;
    queried_at: Date;
  }>("select slug, google_place_id, queried_at from pipeline.google_lookups order by slug");
  const lookups: GoogleLookupCache = {};
  for (const r of lookupRows.rows) {
    lookups[r.slug] = {
      googlePlaceId: r.google_place_id,
      queriedAt: r.queried_at.toISOString(),
    };
  }

  const mergeRows = await db.query<KnownMerge>(
    `select google_place_id as "googlePlaceId", canonical_name as "canonicalName", aliases
     from pipeline.known_merges order by position`
  );

  const venueRows = await db.query(
    `select v.slug as id, v.city, v.lat, v.lng, v.phone, v.website, v.hours,
            v.google_place_id as "googlePlaceId", v.google_rating as "googleRating",
            v.google_rating_count as "googleRatingCount", v.google_maps_uri as "googleMapsUri",
            v.google_primary_type as "googlePrimaryType", v.business_status as "businessStatus",
            v.google_checked_at as "googleCheckedAt",
            coalesce((
              select jsonb_agg(jsonb_build_object('sourceId', s.source, 'excerpt', s.excerpt))
              from public.venue_sources s
              where s.venue_id = v.id and s.excerpt is not null
            ), '[]') as quotes
     from public.venues v
     where v.removed_at is null
     order by v.slug`
  );

  return {
    articles,
    lookups,
    knownMerges: mergeRows.rows,
    venues: venueRows.rows.map(
      (v) =>
        // The pipeline leaves unknown fields out instead of setting them to null.
        Object.fromEntries(
          Object.entries({ ...v, googleCheckedAt: v.googleCheckedAt?.toISOString() }).filter(
            ([key, value]) => value != null || key === "googleRating"
          )
        ) as KnownVenue
    ),
  };
}
