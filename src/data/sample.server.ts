/**
 * Invented places, so that a new checkout, the tests and previews work without the
 * database. Never add collected data here: this repository is public.
 */
import type { HoursEntry, Restaurant, VenueExtras, VenueSummary } from "../types";
import { DATA_MODES, type DataMode } from "./categories";
import { toVenueExtras, toVenueSummary } from "./summary";
import type { VenueDetails } from "./venues";

const ALL_DAY: HoursEntry[] = [{ days: [0, 1, 2, 3, 4, 5, 6], open: "07:00", close: "22:00" }];
const EVENINGS: HoursEntry[] = [{ days: [2, 3, 4, 5, 6], open: "17:00", close: "23:00" }];

/** Two months ago, so the place always counts as new */
const RECENTLY = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const link = (path: string) => `https://example.com/${path}`;

const VENUES: Record<DataMode, Restaurant[]> = {
  restaurants: [
    {
      id: "exempelkrogen-stockholm",
      name: "Exempelkrogen",
      address: "Exempelgatan 1",
      city: "Stockholm",
      lat: 59.3345678912,
      lng: 18.0632,
      priceRange: "lyx",
      cuisine: "Fine dining",
      hours: EVENINGS,
      phone: "08-000 00 00",
      website: link("exempelkrogen"),
      ratings: { michelin: "1_star", whiteguide: "master_class", svd: 5, google: 4.7 },
      links: { michelin: link("michelin"), whiteguide: link("whiteguide"), svd: link("svd") },
      googleRatingCount: 320,
      total: { score: 86, rank: 2, rankRegion: 1 },
      critics: { score: 94, rank: 1, rankRegion: 1 },
      people: { score: 78, rank: 2, rankRegion: 1 },
      metroRegion: "stockholm",
      quotes: [
        { source: "svd", text: "Ett påhittat citat.", url: link("svd"), year: 2026 },
        { source: "whiteguide", text: "Ännu ett påhittat citat.", url: link("whiteguide") },
      ],
    },
    {
      id: "trattoria-prova-goteborg",
      name: "Trattoria Prova",
      address: "Provgatan 2",
      city: "Göteborg",
      lat: 57.7001,
      lng: 11.9702,
      priceRange: "mellan",
      cuisine: "Italienskt",
      hours: ALL_DAY,
      ratings: { whiteguide: "good_class", google: 4.4, thatsup: 4.1 },
      links: { whiteguide: link("whiteguide"), thatsup: link("thatsup") },
      googleRatingCount: 210,
      thatsupReviewCount: 12,
      total: { score: 74, rank: 3, rankRegion: 1 },
      critics: { score: 79, rank: 2, rankRegion: 1 },
      people: { score: 70, rank: 3, rankRegion: 1 },
      metroRegion: "gothenburg",
    },
    {
      id: "testsushi-malmo",
      name: "Testsushi",
      address: "Testgatan 3",
      city: "Malmö",
      lat: 55.6051,
      lng: 13.0038,
      priceRange: "budget",
      cuisine: "Sushi",
      hours: ALL_DAY,
      ratings: { google: 4.2 },
      links: { google: link("google") },
      googleRatingCount: 95,
      total: { score: 81, rank: 1, rankRegion: 1 },
      people: { score: 81, rank: 1, rankRegion: 1 },
      metroRegion: "malmo",
      openedOn: RECENTLY,
      trending: true,
    },
  ],
  bars: [
    {
      id: "bar-exempel-stockholm",
      name: "Bar Exempel",
      address: "Exempelgatan 4",
      city: "Stockholm",
      lat: 59.3152,
      lng: 18.0721,
      cuisine: "Cocktailbar",
      hours: EVENINGS,
      ratings: { falstaff: 90, google: 4.5 },
      links: { falstaff: link("falstaff") },
      total: { score: 79, rank: 1, rankRegion: 1 },
      critics: { score: 86, rank: 1, rankRegion: 1 },
      people: { score: 72, rank: 1, rankRegion: 1 },
      metroRegion: "stockholm",
    },
  ],
  fika: [
    {
      id: "provkafeet-uppsala",
      name: "Provkaféet",
      address: "Provgatan 5",
      city: "Uppsala",
      lat: 59.8586,
      lng: 17.6389,
      cuisine: "Café",
      hours: ALL_DAY,
      ratings: { google: 4.6 },
      links: { google: link("google") },
      total: { score: 77, rank: 1 },
      people: { score: 77, rank: 1 },
      metroRegion: "sweden",
    },
  ],
  hotels: [
    {
      id: "hotell-exempel-stockholm",
      name: "Hotell Exempel",
      address: "Exempelgatan 6",
      city: "Stockholm",
      lat: 59.3401,
      lng: 18.0805,
      ratings: { michelin: "2_key", google: 4.8 },
      links: { michelin: link("michelin") },
      website: link("hotell-exempel"),
      total: { score: 86, rank: 1, rankRegion: 1 },
      critics: { score: 92, rank: 1, rankRegion: 1 },
      people: { score: 80, rank: 1, rankRegion: 1 },
      metroRegion: "stockholm",
    },
  ],
};

export async function findVenueSummaries(category: DataMode): Promise<VenueSummary[]> {
  return VENUES[category].map(toVenueSummary);
}

export async function findVenueExtras(category: DataMode): Promise<Record<string, VenueExtras>> {
  return Object.fromEntries(VENUES[category].map((venue) => [venue.id, toVenueExtras(venue)]));
}

/** One complete venue, whichever category it is in. */
export async function findVenueDetails(
  _category: DataMode,
  id: string
): Promise<VenueDetails | null> {
  for (const category of DATA_MODES) {
    const venue = VENUES[category].find((v) => v.id === id);
    if (venue) return { category, venue };
  }
  return null;
}
