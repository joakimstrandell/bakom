-- Working data for the pipeline lives in its own schema, so the app's role
-- never needs access to it (articles hold full, partly paywalled, text).
create schema if not exists pipeline;

create table pipeline.articles (
  id           text primary key,
  source_id    text not null,
  -- Order within the source. Merge results depend on it.
  position     integer not null,
  url          text not null,
  data         jsonb not null,
  updated_at   timestamptz not null default now()
);
create index articles_source_position_idx on pipeline.articles (source_id, position);

-- Remembers which venues Google has been asked about, including misses.
-- Keyed by slug because rows exist for venues that never became listed.
create table pipeline.google_lookups (
  slug             text primary key,
  google_place_id  text,
  queried_at       timestamptz not null
);

create table pipeline.known_merges (
  google_place_id  text primary key,
  position         integer not null,
  canonical_name   text not null,
  aliases          text[] not null
);

create table public.venues (
  -- Stable identity. Reference this from user data, never the slug:
  -- the slug follows the venue's name and can change between runs.
  id                 uuid primary key default gen_random_uuid(),
  slug               text not null,
  google_place_id    text,

  name               text not null,
  address            text not null,
  city               text not null,
  venue_type         text not null check (venue_type in ('restaurant', 'bar', 'cafe', 'hotel')),
  category           text not null check (category in ('restaurant', 'bar', 'fika', 'hotel', 'exclude')),
  metro_region       text not null check (metro_region in ('stockholm', 'gothenburg', 'malmo', 'sweden')),
  price_range        text,
  cuisine            text,
  lat                double precision,
  lng                double precision,
  phone              text,
  website            text,
  -- [{ days: [0-6, 0 = Sunday], open: "HH:MM", close: "HH:MM" }]
  hours              jsonb,

  google_rating        double precision,
  google_rating_count  integer,
  google_maps_uri      text,
  google_primary_type  text,
  business_status      text,
  -- When Google last returned the venue. Null for venues fetched before this was tracked.
  google_checked_at    timestamptz,

  score              integer not null check (score between 0 and 100),
  score_raw          double precision not null,
  rank_national      integer,
  rank_region        integer,

  created_at         timestamptz not null default now(),
  last_seen_at       timestamptz not null default now(),
  -- Set when a run no longer finds the venue. Rows are never deleted,
  -- so saved places keep pointing at something.
  removed_at         timestamptz,

  -- Deferred so that two venues can swap slugs within one publish.
  constraint venues_slug_key unique (slug) deferrable initially deferred,
  constraint venues_google_place_id_key unique (google_place_id) deferrable initially deferred
);
create index venues_listed_idx on public.venues (category, rank_national)
  where removed_at is null and score > 0;

-- One row per review source that mentions a venue.
create table public.venue_sources (
  venue_id      uuid not null references public.venues (id) on delete cascade,
  source        text not null,
  url           text not null,
  content_type  text not null,
  published_at  timestamptz,
  article_ids   text[] not null,
  -- Rating as the source gives it; shape differs per source (see VenueRatings).
  rating        jsonb,
  -- The same rating on the pipeline's 0-10 scale.
  rating_normalized  double precision,
  excerpt       text,
  primary key (venue_id, source)
);

-- Supabase can serve the public schema over its web API. Without policies, row
-- level security keeps these tables closed there. The owner still has access.
alter table public.venues enable row level security;
alter table public.venue_sources enable row level security;
