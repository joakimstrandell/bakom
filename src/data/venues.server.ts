/**
 * Where venue data comes from. Server only.
 *
 * This is the one file that knows the storage. To move to a database, replace the
 * bodies of the two exported functions; nothing else in the app reads the JSON.
 */
import type { Restaurant, VenueSummary } from "../types";
import { DATA_MODES, type DataMode } from "./categories";
import { toVenueSummary } from "./summary";
import type { VenueDetails } from "./venues";

type Dataset = { summaries: VenueSummary[]; byId: Map<string, Restaurant> };

const SOURCES: Record<DataMode, () => Promise<{ default: unknown }>> = {
  restaurants: () => import("../../pipeline/.data/optimized/restaurants.frontend.json"),
  bars: () => import("../../pipeline/.data/optimized/bars.frontend.json"),
  fika: () => import("../../pipeline/.data/optimized/fika.frontend.json"),
  hotels: () => import("../../pipeline/.data/optimized/hotels.frontend.json"),
};

const datasets = new Map<DataMode, Promise<Dataset>>();

function getDataset(category: DataMode): Promise<Dataset> {
  let dataset = datasets.get(category);
  if (!dataset) {
    dataset = SOURCES[category]().then((module) => {
      const venues = (module.default as Restaurant[]).filter((v) => v.lat && v.lng);
      return {
        summaries: venues.map(toVenueSummary),
        byId: new Map(venues.map((v) => [v.id, v])),
      };
    });
    datasets.set(category, dataset);
  }
  return dataset;
}

/** All venues in a category, without the fields only the detail panel shows. */
export async function findVenueSummaries(category: DataMode): Promise<VenueSummary[]> {
  return (await getDataset(category)).summaries;
}

/** One complete venue. Looks in `category` first, then in the other categories. */
export async function findVenueDetails(
  category: DataMode,
  id: string
): Promise<VenueDetails | null> {
  for (const candidate of [category, ...DATA_MODES.filter((c) => c !== category)]) {
    const venue = (await getDataset(candidate)).byId.get(id);
    if (venue) return { category: candidate, venue };
  }
  return null;
}
