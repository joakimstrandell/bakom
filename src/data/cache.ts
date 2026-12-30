/**
 * For a category's list and extras. After an hour, the next visitor still gets the cached copy
 * at once while Vercel fetches a new one, so nobody waits for a server to start. The URLs carry
 * the build version, so no copy outlives a deploy.
 */
export const VENUE_CACHE_CONTROL =
  "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400";
