import type { VenueSummary } from "../types";

const GENERIC_TYPES = new Set(["Restaurang", "Café", "Bar", "Hotell"]);

/** Derive cuisine list from data, sorted by frequency, min 3 occurrences */
export function deriveCuisines(data: Pick<VenueSummary, "cuisine">[]): string[] {
  const counts: Record<string, number> = {};
  for (const r of data) {
    if (!r.cuisine) continue;
    for (const c of r.cuisine
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)) {
      if (!GENERIC_TYPES.has(c)) counts[c] = (counts[c] || 0) + 1;
    }
  }
  return Object.entries(counts)
    .filter(([, n]) => n >= 3)
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => k);
}
