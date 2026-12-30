/** Venue data from the database. Server only. @see docs/data-loading.md */
import { attachDatabasePool } from "@vercel/functions";
import pg from "pg";
import type { Restaurant, VenueExtras, VenueSummary } from "../types";
import type { DataMode } from "./categories";
import { toCategory, toSummary, toVenue, type SummaryRow, type VenueRow } from "./rows";
import { toVenueExtras } from "./summary";
import supabaseCa from "./supabase-ca.crt?raw";
import type { VenueDetails } from "./venues";

/** How long a running server uses a list before it asks the database again. */
const LIST_MAX_AGE_MS = 5 * 60 * 1000;

const CATEGORIES: Record<DataMode, string> = {
  restaurants: "restaurant",
  bars: "bar",
  fika: "fika",
  hotels: "hotel",
};

let pool: pg.Pool | undefined;

export function getPool(): pg.Pool {
  if (!pool) {
    const url = new URL(process.env.DATABASE_URL!);
    const isLocal = ["localhost", "127.0.0.1"].includes(url.hostname);
    // pg lets an sslmode in the URL replace the ssl option below
    url.searchParams.delete("sslmode");
    pool = new pg.Pool({
      connectionString: url.toString(),
      // Supabase signs its own certificates
      ssl: isLocal ? false : { ca: supabaseCa },
      max: 3,
      connectionTimeoutMillis: 5000,
      query_timeout: 10_000,
      idleTimeoutMillis: 5000,
    });
    // A dropped idle connection is replaced on the next query
    pool.on("error", (error) => console.error("Database connection lost:", error.message));
    attachDatabasePool(pool);
  }
  return pool;
}

// ─── Lists ───────────────────────────────────────────────────────

/** New and trending places are shown before they have a score. */
const LISTED = `v.removed_at is null and v.lat is not null and v.lng is not null
  and (v.score > 0 or v.opened_on is not null or v.trending)`;

const SCORES = `v.score, v.rank_national, v.rank_region,
         v.critic_score, v.critic_rank_national, v.critic_rank_region,
         v.people_score, v.people_rank_national, v.people_rank_region`;

const LIST_SQL = `
  select v.slug, v.name, v.address, v.city, v.price_range, v.cuisine, v.hours, v.lat, v.lng,
         v.google_rating, v.metro_region, ${SCORES},
         v.opened_on::text, v.trending,
         (select jsonb_object_agg(s.source, s.rating)
          from public.venue_sources s
          where s.venue_id = v.id and s.rating is not null) as ratings
  from public.venues v
  where v.category = $1 and ${LISTED}
  order by v.rank_national, v.slug`;

type CachedList = { venues: Promise<VenueSummary[]>; loadedAt: number; refreshing: boolean };

const lists = new Map<DataMode, CachedList>();

async function queryList(category: DataMode): Promise<VenueSummary[]> {
  const { rows } = await getPool().query<SummaryRow>(LIST_SQL, [CATEGORIES[category]]);
  return rows.map(toSummary);
}

/** All venues in a category. An older list is used while a new one is fetched. */
export function findVenueSummaries(category: DataMode): Promise<VenueSummary[]> {
  const cached = lists.get(category);
  if (!cached) {
    const venues = queryList(category);
    lists.set(category, { venues, loadedAt: Date.now(), refreshing: false });
    venues.catch(() => lists.delete(category));
    return venues;
  }
  if (Date.now() - cached.loadedAt > LIST_MAX_AGE_MS && !cached.refreshing) {
    cached.refreshing = true;
    queryList(category)
      .then((venues) => {
        lists.set(category, {
          venues: Promise.resolve(venues),
          loadedAt: Date.now(),
          refreshing: false,
        });
      })
      .catch((error) => {
        cached.refreshing = false;
        console.error(`Could not refresh ${category}:`, error);
      });
  }
  return cached.venues;
}

// ─── Details ─────────────────────────────────────────────────────

const DETAILS_SELECT = `
  select v.slug, v.name, v.address, v.city, v.price_range, v.cuisine, v.hours, v.lat, v.lng,
         v.google_rating, v.metro_region, ${SCORES},
         v.opened_on::text, v.trending,
         v.category, v.phone, v.website, v.google_rating_count, v.google_maps_uri,
         (select jsonb_agg(jsonb_build_object(
            'source', s.source, 'url', s.url, 'rating', s.rating,
            'excerpt', s.excerpt, 'published_at', s.published_at))
          from public.venue_sources s
          where s.venue_id = v.id) as sources
  from public.venues v`;

const DETAILS_SQL = `${DETAILS_SELECT}
  where v.slug = $1 and v.category <> 'exclude' and ${LISTED}`;

const EXTRAS_SQL = `${DETAILS_SELECT}
  where v.category = $1 and ${LISTED}`;

/** What the list leaves out, by venue id. Vercel caches the response, so it is not kept here. */
export async function findVenueExtras(category: DataMode): Promise<Record<string, VenueExtras>> {
  const { rows } = await getPool().query<VenueRow>(EXTRAS_SQL, [CATEGORIES[category]]);
  return Object.fromEntries(rows.map((row) => [row.slug, toVenueExtras(toVenue(row))]));
}

/** One complete venue, whichever category it is in. */
export async function findVenueDetails(
  _category: DataMode,
  id: string
): Promise<VenueDetails | null> {
  const { rows } = await getPool().query<VenueRow>(DETAILS_SQL, [id]);
  if (rows.length === 0) return null;
  const venue: Restaurant = toVenue(rows[0]);
  return { category: toCategory(rows[0].category), venue };
}
