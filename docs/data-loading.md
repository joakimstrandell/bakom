# Data loading

The app loads a category's list first and a venue's details when it is opened.

| Data | When | How |
|------|------|-----|
| List: what the map, list, search and filters read | First visit to a category | `GET /api/venues/:category` |
| Details: also links, phone, website, review counts, review quotes | When a venue is opened | Server function called by the detail route's `loader` |

## Files

- `src/data/venues.server.ts` – The only file that knows where data is stored (today the four `*.frontend.json` files). To move to a database, replace the bodies of `findVenueSummaries` and `findVenueDetails`.
- `src/data/venues.ts` – What routes and components use: `loadVenueList`, `getVenueList`, `loadVenueDetails`.
- `src/data/summary.ts` – Which fields are in the list. A new filter, or a new field in the list, must be added here and to `VenueSummary` in `src/types.ts`.
- `src/data/categories.ts` – Categories and how URLs map to them.

## Behavior worth knowing

- The list is not returned from a route loader, because loader data is also written into the HTML and would be downloaded twice.
- The HTML preloads the list, and `hydrate` in `src/router.tsx` waits for it before React takes over.
- The detail panel opens at once with the list entry and fills in when the details arrive.
- The list URL contains the build time, and responses are cached for a day. If data starts to change without a deploy, shorten the cache in `src/routes/api/venues.$category.ts`.
