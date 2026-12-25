import type { SideScore, VenueSummary } from "../types";

/** The scores of a place: both sides combined, guides and newspapers, or visitors. */
export const SCORES = ["total", "critics", "people"] as const;
export type ScoreKind = (typeof SCORES)[number];

export const SORT_OPTIONS = [...SCORES, "distance", "name"] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];

export const DEFAULT_SORT: SortOption = "total";

/** The score to show while sorting: the one sorted by, or else the combined one. */
export function shownScore(sort: SortOption): ScoreKind {
  return sort === "distance" || sort === "name" ? "total" : sort;
}

/** A venue with the score and rank to show. */
export type RankedVenue = VenueSummary & Partial<SideScore>;

/** Every venue, best first. Those without the score come last. */
export function rankByScore(venues: VenueSummary[], kind: ScoreKind): RankedVenue[] {
  return venues
    .map((venue) => ({ ...venue, ...venue[kind] }))
    .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || 0);
}

/**
 * The venues to list. Sorting by critics leaves out the many places they haven't rated.
 * Otherwise, places without a score stay in the list, so that new ones can be found.
 */
export function listedByScore(venues: RankedVenue[], kind: ScoreKind): RankedVenue[] {
  return kind === "critics" ? venues.filter((venue) => venue.score != null) : venues;
}
