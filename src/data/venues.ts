/**
 * Venue data access for the app. Routes and components go through this file.
 *
 * - A category's list is fetched once, then read synchronously while rendering.
 *   It is not returned from a route loader, because loader data is also written
 *   into the HTML and visitors would download the list twice.
 * - A venue's details are fetched when it is opened.
 */
import { createIsomorphicFn, createServerFn } from "@tanstack/react-start";
import { deriveCuisines } from "../lib/cuisines";
import type { Restaurant, VenueSummary } from "../types";
import { isDataMode, type DataMode } from "./categories";

export type VenueList = { venues: VenueSummary[]; cuisines: string[] };

/** `category` is where the venue was found, which can differ from the URL's category. */
export type VenueDetails = { category: DataMode; venue: Restaurant };

// ─── Lists ───────────────────────────────────────────────────────

/** Versioned by build so that a new deploy is never answered from an old cache. */
export function venueListUrl(category: DataMode): string {
  return `/api/venues/${category}?v=${encodeURIComponent(__BUILD_TIME__)}`;
}

const fetchVenueSummaries = createIsomorphicFn()
  .server(async (category: DataMode): Promise<VenueSummary[]> => {
    const { findVenueSummaries } = await import("./venues.server");
    return findVenueSummaries(category);
  })
  .client(async (category: DataMode): Promise<VenueSummary[]> => {
    const response = await fetch(venueListUrl(category));
    if (!response.ok) throw new Error(`Could not load ${category}: ${response.status}`);
    return response.json();
  });

const lists = new Map<DataMode, VenueList>();
const pending = new Map<DataMode, Promise<void>>();

/** Make a category's list available to `getVenueList`. A failed load can be retried. */
export function loadVenueList(category: DataMode): Promise<void> {
  if (lists.has(category)) return Promise.resolve();

  let request = pending.get(category);
  if (!request) {
    request = fetchVenueSummaries(category)
      .then((venues) => {
        lists.set(category, { venues, cuisines: deriveCuisines(venues) });
      })
      .finally(() => pending.delete(category));
    pending.set(category, request);
  }
  return request;
}

export function hasVenueList(category: DataMode): boolean {
  return lists.has(category);
}

/** Read a loaded list. Throws if `loadVenueList` has not finished for the category. */
export function getVenueList(category: DataMode): VenueList {
  const list = lists.get(category);
  if (!list) throw new Error(`The ${category} list is not loaded`);
  return list;
}

// ─── Details ─────────────────────────────────────────────────────

const fetchVenueDetails = createServerFn({ method: "GET" })
  .inputValidator((data: { category: DataMode; id: string }) => {
    if (!isDataMode(data?.category) || typeof data.id !== "string") {
      throw new Error("Invalid venue request");
    }
    return data;
  })
  .handler(async ({ data }): Promise<VenueDetails | null> => {
    const { findVenueDetails } = await import("./venues.server");
    return findVenueDetails(data.category, data.id);
  });

/** One complete venue, or null if no category has the id. */
export function loadVenueDetails(category: DataMode, id: string): Promise<VenueDetails | null> {
  return fetchVenueDetails({ data: { category, id } });
}
