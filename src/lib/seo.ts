import type { Restaurant } from "../types";
import type { TFunction } from "i18next";
import { cuisineLabel } from "./cuisines";

const SITE_NAME = "Bakom";
const BASE_URL = "https://bakom.se";

type HeadConfig = {
  meta: Array<Record<string, string>>;
  links: Array<Record<string, string>>;
};

type VenueType = "restaurant" | "bar" | "fika" | "hotel";

const PREFIX_MAP: Record<VenueType, string> = {
  restaurant: "r",
  bar: "b",
  fika: "f",
  hotel: "h",
};

/** Generate SEO head config for the homepage */
export function homeHead(t: TFunction): HeadConfig {
  const title = SITE_NAME;
  const description = t("seo.restaurants");

  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: BASE_URL },
      { property: "og:site_name", content: SITE_NAME },
    ],
    links: [{ rel: "canonical", href: BASE_URL }],
  };
}

/** Generate SEO head config for a listing page (bars, fika, hotels) */
export function listingHead(type: "bars" | "fika" | "hotels", t: TFunction): HeadConfig {
  const title = `${t(`header.${type}`)} | ${SITE_NAME}`;
  const description = t(`seo.${type}`);

  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: SITE_NAME },
    ],
    // No canonical/og:url — listing routes are also layouts for /:id child routes
    links: [],
  };
}

/** Generate SEO head config for a venue detail page */
export function venueHead(
  venue: Restaurant | undefined,
  type: VenueType,
  t: TFunction
): HeadConfig {
  if (!venue) {
    return { meta: [{ title: SITE_NAME }], links: [] };
  }

  const prefix = PREFIX_MAP[type];
  const url = `${BASE_URL}/${prefix}/${venue.id}`;

  const title = `${venue.name} | ${SITE_NAME}`;

  // Build description from available data
  const parts: string[] = [];
  if (venue.cuisine) parts.push(cuisineLabel(venue.cuisine, t));
  if (venue.address && venue.city) parts.push(`${venue.address}, ${venue.city}`);
  else if (venue.city) parts.push(venue.city);
  if (venue.total) parts.push(t("seo.total", { score: venue.total.score }));
  if (venue.critics) parts.push(t("seo.critics", { score: venue.critics.score }));
  if (venue.people) parts.push(t("seo.people", { score: venue.people.score }));

  const description = parts.join(" · ");

  const meta: Array<Record<string, string>> = [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: type === "restaurant" ? "restaurant" : "website" },
    { property: "og:url", content: url },
    { property: "og:site_name", content: SITE_NAME },
  ];

  return {
    meta,
    links: [{ rel: "canonical", href: url }],
  };
}
