# Data loading

The app loads a category's list first, and the rest of the details for the whole category in the background.

| Data | When | How |
|------|------|-----|
| List: what the map, list, search and filters read | First visit to a category | `GET /api/venues/:category` |
| Extras: links, phone, website, review counts, review quotes | After the list, with low priority | `GET /api/venue-extras/:category` |
| Details: all of one venue | Direct links, and venues opened before the extras are here | Server function called by the detail route's `loader` |

## Files

- `src/data/venues.server.ts` – Chooses the source: the database if `DATABASE_URL` is set, otherwise the sample. The live app always uses the database.
- `src/data/database.server.ts` – The queries. `src/data/rows.ts` turns the rows into the app's shapes.
- `src/data/sample.server.ts` – A few invented places. They need no setup, so a new checkout, the tests and previews work without a password. This repository is public, so collected data must not be added here.
- `src/data/venues.ts` – What routes and components use: `loadVenueList`, `getVenueList`, `loadVenueDetails`.
- `src/data/summary.ts` – Which fields are in the list and which are in the extras. A new field must be added to one of them, and to `VenueSummary` or `VenueExtras` in `src/types.ts`.
- `src/data/categories.ts` – Categories and how URLs map to them.
- `src/data/sitemap.ts` – `/sitemap.xml`, built from the lists and cached for a day.

## Behavior worth knowing

- The list is not returned from a route loader, because loader data is also written into the HTML and would be downloaded twice.
- The HTML preloads the list, and `hydrate` in `src/router.tsx` waits for it before React takes over.
- A click normally needs no request: the detail route's loader puts the list entry and the extras together. The extras come from Vercel's cache, so opening a venue does not wait for a server to start or for the database.
- Resting the pointer on a place for 200 ms, on the map or in the list, runs the loader ahead of the click. That matters when the extras are not here yet. A finger on a place in the list does so at once.
- The detail routes set `codeSplitGroupings: []`. Otherwise the first click also waits for a file with their empty component.
- The detail panel opens at once with the list entry and fills in when the details arrive.
- The list and the extras are cached for an hour on Vercel and five minutes in the browser and on a running server. New data shows up without a deploy, at the latest on the second visit after that.
- The list URL contains the build time, so a deploy never gets a list with an old shape.
- There is no copy of the data in this repository. If the database can't be reached and nothing is cached, the app shows its error message. Supabase pauses free projects that are not used for a while.

## Database

The tables are created in the bakom-data repository (`pipeline/db/migrations`). The app only reads `venues` and `venue_sources`, and shows venues with `removed_at` null, a position, and a category other than `exclude`. They also need a score above 0, unless they are new (`opened_on`) or `trending`: new places are shown before anyone has rated them.

`DATABASE_URL` is the transaction pooler address (port 6543) with the login `app_reader`, which can read those two tables and add [suggestions](suggestions.md), nothing else. The tables have row level security on, with a read policy for `app_reader` only, so Supabase's public web API returns nothing from them. The connection is checked against Supabase's CA certificate (`src/data/supabase-ca.crt`, valid until April 2031).

The functions run in Stockholm (`arn1` in `vite.config.ts`), next to the database.
