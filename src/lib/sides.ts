import type { SideScore, VenueSummary } from "../types";

/** Whose opinion the app shows: guides and newspapers, or visitors. */
export const SIDES = ["people", "critics"] as const;
export type Side = (typeof SIDES)[number];

/** People have rated nearly every place, so nothing is hidden at first */
export const DEFAULT_SIDE: Side = "people";

/** A venue with the score and rank of the chosen side. */
export type RankedVenue = VenueSummary & Partial<SideScore>;

/** Every venue, best first. Those the side hasn't rated come last. */
export function rankBySide(venues: VenueSummary[], side: Side): RankedVenue[] {
  return venues
    .map((venue) => ({ ...venue, ...venue[side] }))
    .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || 0);
}

/**
 * The venues to list. Critics have rated only some places, so the rest are left out there.
 * People's list keeps places without votes, so that new ones can be found.
 */
export function listedBySide(venues: RankedVenue[], side: Side): RankedVenue[] {
  return side === "critics" ? venues.filter((venue) => venue.score != null) : venues;
}
