import type { Restaurant, VenueExtras, VenueSummary } from "../types";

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
    total: venue.total,
    critics: venue.critics,
    people: venue.people,
    metroRegion: venue.metroRegion,
    openedOn: venue.openedOn,
    trending: venue.trending,
  };
}

/** The rest of the venue. A new field in the details must be added here and to `VenueExtras`. */
export function toVenueExtras(venue: Restaurant): VenueExtras {
  return {
    links: venue.links,
    phone: venue.phone,
    website: venue.website,
    googleRatingCount: venue.googleRatingCount,
    thatsupReviewCount: venue.thatsupReviewCount,
    quotes: venue.quotes,
  };
}
