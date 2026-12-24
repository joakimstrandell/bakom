/** Publish — write the pipeline's results to the database. @see docs/pipeline.md */

import { randomUUID } from "crypto";
import type { Article } from "../types.js";
import type { Venue } from "../merge/venue.js";
import type { EnrichedVenue, GoogleLookupCache, KnownMerge } from "../refine/google.js";
import { inTransaction, type Db } from "./client.js";
import { buildVenueRecords } from "./records.js";

export type PipelineData = {
  /** Articles per source, in collection order. Sources left out are not touched. */
  articles: Record<string, Article[]>;
  lookups: GoogleLookupCache;
  knownMerges: KnownMerge[];
  merged: Venue[];
  refined: EnrichedVenue[];
};

export type PublishCounts = Record<string, number>;

/** A list this much shorter than what is stored points to a failed collection. */
const MIN_SHARE_OF_PREVIOUS = 0.8;
const BATCH_SIZE = 1000;

function assertNoSuddenDrop(label: string, previous: number, next: number): void {
  if (next < previous * MIN_SHARE_OF_PREVIOUS) {
    throw new Error(
      `${label} would drop from ${previous} to ${next}. Nothing was published. ` +
        "Use --force if this is expected."
    );
  }
}

/** Run `sql` once per batch, with the batch as a JSON array in $1. */
async function writeInBatches(db: Db, sql: string, rows: unknown[]): Promise<void> {
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    await db.query(sql, [JSON.stringify(rows.slice(i, i + BATCH_SIZE))]);
  }
}

async function count(db: Db, sql: string, params: unknown[] = []): Promise<number> {
  const { rows } = await db.query<{ n: number }>(sql, params);
  return Number(rows[0].n);
}

async function publishArticles(
  db: Db,
  articles: Record<string, Article[]>,
  force: boolean
): Promise<void> {
  for (const [sourceId, list] of Object.entries(articles)) {
    const previous = await count(
      db,
      "select count(*) as n from pipeline.articles where source_id = $1",
      [sourceId]
    );
    if (!force) assertNoSuddenDrop(`Articles from ${sourceId}`, previous, list.length);

    await writeInBatches(
      db,
      `insert into pipeline.articles as a (id, source_id, position, url, data)
       select id, source_id, position, url, data
       from jsonb_to_recordset($1::jsonb)
         as r(id text, source_id text, position int, url text, data jsonb)
       on conflict (id) do update set
         source_id = excluded.source_id, position = excluded.position,
         url = excluded.url, data = excluded.data, updated_at = now()
       where (a.source_id, a.position, a.url, a.data)
         is distinct from (excluded.source_id, excluded.position, excluded.url, excluded.data)`,
      list.map((a, position) => ({ id: a.id, source_id: sourceId, position, url: a.url, data: a }))
    );
    await db.query("delete from pipeline.articles where source_id = $1 and id <> all($2::text[])", [
      sourceId,
      list.map((a) => a.id),
    ]);
  }
}

async function publishGoogleState(
  db: Db,
  lookups: GoogleLookupCache,
  knownMerges: KnownMerge[]
): Promise<void> {
  await writeInBatches(
    db,
    `insert into pipeline.google_lookups (slug, google_place_id, queried_at)
     select slug, google_place_id, queried_at
     from jsonb_to_recordset($1::jsonb)
       as r(slug text, google_place_id text, queried_at timestamptz)
     on conflict (slug) do update set
       google_place_id = excluded.google_place_id, queried_at = excluded.queried_at`,
    Object.entries(lookups).map(([slug, l]) => ({
      slug,
      google_place_id: l.googlePlaceId,
      queried_at: l.queriedAt,
    }))
  );
  await writeInBatches(
    db,
    `insert into pipeline.known_merges (google_place_id, position, canonical_name, aliases)
     select google_place_id, position, canonical_name, aliases
     from jsonb_to_recordset($1::jsonb)
       as r(google_place_id text, position int, canonical_name text, aliases text[])
     on conflict (google_place_id) do update set
       position = excluded.position, canonical_name = excluded.canonical_name,
       aliases = excluded.aliases`,
    knownMerges.map((m, position) => ({
      google_place_id: m.googlePlaceId,
      position,
      canonical_name: m.canonicalName,
      aliases: m.aliases,
    }))
  );
}

type ExistingVenue = { id: string; slug: string; google_place_id: string | null };

/**
 * Give every slug the ID its venue already has, or a new one.
 * The place ID decides first, since a venue's slug changes with its name.
 */
export function assignVenueIds(
  venues: { slug: string; google_place_id: string | null }[],
  existing: ExistingVenue[]
): Map<string, string> {
  const byPlaceId = new Map(existing.map((e) => [e.google_place_id, e.id]));
  const bySlug = new Map(existing.map((e) => [e.slug, e.id]));
  const ids = new Map<string, string>();
  const taken = new Set<string>();

  const claim = (slug: string, id: string | undefined): void => {
    if (!id || taken.has(id) || ids.has(slug)) return;
    ids.set(slug, id);
    taken.add(id);
  };

  for (const v of venues) if (v.google_place_id) claim(v.slug, byPlaceId.get(v.google_place_id));
  for (const v of venues) claim(v.slug, bySlug.get(v.slug));
  for (const v of venues) claim(v.slug, randomUUID());
  return ids;
}

async function publishVenues(db: Db, data: PipelineData, force: boolean): Promise<PublishCounts> {
  const { venues, sources } = buildVenueRecords(
    data.merged,
    data.refined,
    Object.values(data.articles).flat()
  );

  if (!force) {
    const previous = await count(
      db,
      "select count(*) as n from public.venues where removed_at is null"
    );
    assertNoSuddenDrop("Venues", previous, venues.length);
  }

  const { rows: existing } = await db.query<ExistingVenue>(
    "select id, slug, google_place_id from public.venues"
  );
  const ids = assignVenueIds(venues, existing);

  const columns = Object.keys(venues[0]);
  await writeInBatches(
    db,
    `insert into public.venues (id, ${columns.join(", ")})
     select id, ${columns.join(", ")}
     from jsonb_populate_recordset(null::public.venues, $1::jsonb)
     on conflict (id) do update set
       ${columns.map((c) => `${c} = excluded.${c}`).join(", ")},
       last_seen_at = now(), removed_at = null`,
    venues.map((v) => ({ id: ids.get(v.slug), ...v }))
  );

  const currentIds = [...ids.values()];
  await db.query(
    "update public.venues set removed_at = now() where removed_at is null and id <> all($1::uuid[])",
    [currentIds]
  );
  // Covers venues that are no longer updated by the statement above.
  await db.exec(
    `update public.venues set google_lat = null, google_lng = null
     where google_lat is not null and google_checked_at < now() - interval '30 days'`
  );

  await db.query("delete from public.venue_sources where venue_id = any($1::uuid[])", [currentIds]);
  await writeInBatches(
    db,
    `insert into public.venue_sources
     select * from jsonb_populate_recordset(null::public.venue_sources, $1::jsonb)`,
    sources.map(({ slug, ...s }) => ({ venue_id: ids.get(slug), ...s }))
  );

  return { venues: venues.length, "venue sources": sources.length };
}

/** Compare what was meant to be written with what the tables now hold. */
async function verify(db: Db, expected: PublishCounts, sourceIds: string[]): Promise<void> {
  const actual: PublishCounts = {
    articles: await count(
      db,
      "select count(*) as n from pipeline.articles where source_id = any($1::text[])",
      [sourceIds]
    ),
    venues: await count(db, "select count(*) as n from public.venues where removed_at is null"),
    "venue sources": await count(
      db,
      `select count(*) as n from public.venue_sources s
       join public.venues v on v.id = s.venue_id where v.removed_at is null`
    ),
  };
  for (const [name, n] of Object.entries(actual)) {
    if (n !== expected[name]) {
      throw new Error(`Expected ${expected[name]} ${name} in the database but found ${n}.`);
    }
  }
}

/** Write everything in one transaction: either the whole run lands or nothing does. */
export async function publish(
  db: Db,
  data: PipelineData,
  { force = false }: { force?: boolean } = {}
): Promise<PublishCounts> {
  if (data.refined.length === 0) throw new Error("No venues to publish.");

  return inTransaction(db, async () => {
    await publishArticles(db, data.articles, force);
    await publishGoogleState(db, data.lookups, data.knownMerges);
    const venueCounts = await publishVenues(db, data, force);

    const counts: PublishCounts = {
      articles: Object.values(data.articles).reduce((sum, list) => sum + list.length, 0),
      "Google lookups": Object.keys(data.lookups).length,
      "known merges": data.knownMerges.length,
      ...venueCounts,
    };
    await verify(db, counts, Object.keys(data.articles));
    return counts;
  });
}
