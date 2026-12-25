import type { Restaurant, VenueSummary } from "../types";

/** Six decimals is about 0.1 m; the source values carry up to 15. */
function roundCoordinate(value: number | null): number | null {
  return value == null ? null : Math.round(value * 1e6) / 1e6;
}

/** Keep only what the map, list, search and filters read. The rest loads with the venue. */
export function toVenueSummary(venue: Restaurant): VenueSummary {
  return {
    id: venue.id,
    name: venue.name,
    address: venue.address,
    city: venue.city,
    priceRange: venue.priceRange,
    cuisine: venue.cuisine,
    hours: venue.hours,
    lat: roundCoordinate(venue.lat),
    lng: roundCoordinate(venue.lng),
    ratings: venue.ratings,
    bakomScore: venue.bakomScore,
    bakomRank: venue.bakomRank,
    bakomRankRegion: venue.bakomRankRegion,
    metroRegion: venue.metroRegion,
    openedOn: venue.openedOn,
    trending: venue.trending,
  };
}
