import type { VenueSummary } from "../types";

/** What a place is up and coming for. A place can be both. */
export type UpcomingFilter = "new" | "trending";

const NEW_FOR_MONTHS = 18;

/** Opened in the last year and a half. The opening date can be approximate. */
export function isNew(venue: Pick<VenueSummary, "openedOn">, now = new Date()): boolean {
  if (!venue.openedOn) return false;
  const oldest = new Date(now);
  oldest.setUTCMonth(oldest.getUTCMonth() - NEW_FOR_MONTHS);
  return venue.openedOn >= oldest.toISOString().slice(0, 10);
}
