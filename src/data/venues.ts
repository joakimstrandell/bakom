/**
 * Venue data access for the app. Routes and components go through this file.
 *
 * - A category's list is fetched once, then read synchronously while rendering.
 *   It is not returned from a route loader, because loader data is also written
 *   into the HTML and visitors would download the list twice.
 * - What the list leaves out follows in the background for the whole category, so that
 *   opening a venue needs no request. Until then, details are fetched for one venue.
 */
import { createIsomorphicFn, createServerFn } from "@tanstack/react-start";
import { deriveCuisines } from "../lib/cuisines";
import type { Restaurant, VenueExtras, VenueSummary } from "../types";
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

// ─── Extras ──────────────────────────────────────────────────────

const extras = new Map<DataMode, Record<string, VenueExtras>>();
const pendingExtras = new Set<DataMode>();

/** Browser only. Gives way to everything else, and may fail: details then load one by one. */
export async function loadVenueExtras(category: DataMode): Promise<void> {
  if (extras.has(category) || pendingExtras.has(category)) return;
  pendingExtras.add(category);
  try {
    const url = `/api/venue-extras/${category}?v=${encodeURIComponent(__BUILD_TIME__)}`;
    const response = await fetch(url, { priority: "low" });
    if (response.ok) extras.set(category, await response.json());
  } catch {
    // Tried again the next time the category is shown
  } finally {
    pendingExtras.delete(category);
  }
}

/** The complete venue, if both halves are in the browser already. */
function findLoadedDetails(category: DataMode, id: string): VenueDetails | null {
  const rest = extras.get(category)?.[id];
  const summary = rest && lists.get(category)?.venues.find((venue) => venue.id === id);
  return summary ? { category, venue: { ...summary, ...rest } } : null;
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
export async function loadVenueDetails(
  category: DataMode,
  id: string
): Promise<VenueDetails | null> {
  return findLoadedDetails(category, id) ?? fetchVenueDetails({ data: { category, id } });
}
