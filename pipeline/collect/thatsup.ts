/**
 * Thatsup collector — Swedish restaurant/bar/café user ratings.
 *
 * Scrapes JSON-LD structured data directly from thatsup.se listing pages.
 * No browser/Chrome MCP needed — the site serves server-rendered HTML.
 *
 * Data: name, address, coordinates, rating (0-5), review count, cuisine, price range.
 * Pagination: ?page=N with 100 items per page, starting at 1.
 *
 * Note: Thatsup listing pages return mixed venue types in the JSON-LD @graph
 * (e.g. bars and cafés appear on restaurant pages). We use the ItemList to
 * determine pagination boundaries and the @type field for actual venue type.
 *
 * @see docs/pipeline.md
 */

import { createHash } from "crypto";
import { fetchWithRetry, sleep } from "../utils/fetch.js";
import { keepMissing } from "../utils/previous.js";
import { normalizeVenueName, normalizeCity, normalizePriceRange } from "../utils/normalize.js";
import type { Article, VenueType } from "../types.js";
import type { Collector } from "./types.js";

// ─── Config ─────────────────────────────────────────────────────

const SOURCE_ID = "thatsup";
const BASE_URL = "https://thatsup.se";
const DELAY_MS = 300;
const PAGE_SIZE = 100;
const MAX_PAGES = 100;
/** Give up on the source after this many failed listings in a row */
const MAX_FAILURES_IN_ROW = 3;

const CITIES = [
  "sverige", // national — catches venues in smaller towns
  "stockholm",
  "goteborg",
  "malmo",
  "uppsala",
  "gotland",
  "are",
  "boras",
  "vasteras",
  "halmstad",
  "vaxjo",
  "jonkoping",
  "helsingborg",
  "linkoping",
  "norrkoping",
  "orebro",
  "umea",
];

const CATEGORIES: { slug: string; fallbackType: VenueType }[] = [
  { slug: "restaurang", fallbackType: "restaurant" },
  { slug: "bar", fallbackType: "bar" },
  { slug: "cafe", fallbackType: "cafe" },
  { slug: "hotell/hotell", fallbackType: "hotel" },
];

// ─── Types ──────────────────────────────────────────────────────

interface ThatsupJsonLdVenue {
  "@id"?: string;
  "@type"?: string;
  name?: string;
  url?: string;
  address?: {
    streetAddress?: string;
    postalCode?: string;
    addressLocality?: string;
  };
  geo?: {
    latitude?: number;
    longitude?: number;
  };
  aggregateRating?: {
    ratingValue?: number;
    reviewCount?: number;
  };
  servesCuisine?: string[];
  priceRange?: string;
}

// ─── Helpers ────────────────────────────────────────────────────

function articleId(url: string): string {
  return createHash("sha256").update(`${SOURCE_ID}:${url}`).digest("hex").slice(0, 16);
}

function now(): string {
  return new Date().toISOString();
}

/** Map @type to venueType */
function resolveVenueType(jsonLdType: string | undefined, fallbackType: VenueType): VenueType {
  switch (jsonLdType) {
    case "Restaurant":
      return "restaurant";
    case "BarOrPub":
      return "bar";
    case "CafeOrCoffeeShop":
      return "cafe";
    case "Hotel":
      return "hotel";
    default:
      return fallbackType;
  }
}

/** Extract venues from JSON-LD @graph, filtered by ItemList membership.
 *  Returns { venues, itemIds } where itemIds are the raw ItemList entries
 *  (used for pagination). */
function extractFromPage(html: string): {
  venues: ThatsupJsonLdVenue[];
  itemIds: string[];
} {
  const regex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;

  while ((match = regex.exec(html)) !== null) {
    try {
      const data = JSON.parse(match[1]);

      if (data["@graph"] && Array.isArray(data["@graph"])) {
        const graph = data["@graph"] as Record<string, unknown>[];

        // Find ItemList to get the listed venue @ids
        const itemList = graph.find((n) => n["@type"] === "ItemList") as
          | { itemListElement?: Array<{ item?: { "@id"?: string } }> }
          | undefined;

        const itemIds = new Set(
          itemList?.itemListElement?.map((e) => e.item?.["@id"]).filter(Boolean) ?? []
        );

        // Get venue nodes that are in the ItemList
        const venueTypes = new Set([
          "Restaurant",
          "BarOrPub",
          "CafeOrCoffeeShop",
          "Hotel",
          "FoodEstablishment",
          "LocalBusiness",
        ]);

        const venues = graph.filter(
          (node) =>
            typeof node["@type"] === "string" &&
            venueTypes.has(node["@type"]) &&
            (itemIds.size === 0 || itemIds.has(node["@id"] as string))
        ) as unknown as ThatsupJsonLdVenue[];

        return { venues, itemIds: [...itemIds] as string[] };
      }
    } catch {
      // Skip invalid JSON
    }
  }
  return { venues: [], itemIds: [] };
}

/** Convert a single JSON-LD venue to Article */
function venueToArticle(venue: ThatsupJsonLdVenue, fallbackType: VenueType): Article | null {
  const url = venue.url || venue["@id"];
  if (!venue.name || !url) return null;
  if (!venue.aggregateRating?.ratingValue) return null;

  const venueType = resolveVenueType(venue["@type"], fallbackType);
  const city = venue.address?.addressLocality || "";

  return {
    id: articleId(url),
    sourceId: SOURCE_ID,
    url,
    title: venue.name,
    publishedAt: "",
    contentType: "review",
    bodyText: "",

    venueType,
    venueName: normalizeVenueName(venue.name),
    venueAddress: venue.address?.streetAddress || undefined,
    venueCity: city ? normalizeCity(city) : undefined,

    score: venue.aggregateRating.ratingValue,
    reviewCount: venue.aggregateRating.reviewCount || undefined,
    cuisine: venue.servesCuisine?.length ? venue.servesCuisine : undefined,
    priceRange: normalizePriceRange(venue.priceRange || ""),

    lat: venue.geo?.latitude ?? null,
    lng: venue.geo?.longitude ?? null,

    collectedAt: now(),
  };
}

/** All venues in one city and category, across its pages */
async function fetchListing(city: string, slug: string): Promise<ThatsupJsonLdVenue[]> {
  const found: ThatsupJsonLdVenue[] = [];
  let lastPageIds = "";

  // Pages start at 1, and page 0 repeats it. No `sort` parameter, because
  // thatsup.se/robots.txt asks crawlers not to use it.
  for (let page = 1; page <= MAX_PAGES; page++) {
    const url = `${BASE_URL}/${city}/explore/${slug}?page=${page}`;
    const res = await fetchWithRetry(url, { allowStatus: [404] });
    if (res.status === 404) break;

    const { venues, itemIds } = extractFromPage(await res.text());

    // Stop at the end, or if the site repeats the same page
    const pageIds = itemIds.join();
    if (itemIds.length === 0 || pageIds === lastPageIds) break;
    lastPageIds = pageIds;

    found.push(...venues);

    // Paginate based on ItemList count, not deduped venue count
    if (itemIds.length < PAGE_SIZE) break;
    await sleep(DELAY_MS);
  }
  return found;
}

// ─── Main Collector ─────────────────────────────────────────────

export const collectThatsup: Collector = async ({ previous }) => {
  console.log("\n=== Thatsup ===\n");

  const seenUrls = new Set<string>();
  const scraped: Article[] = [];
  const failedListings: string[] = [];
  let failuresInRow = 0;

  for (const { slug, fallbackType } of CATEGORIES) {
    const before = scraped.length;

    for (const city of CITIES) {
      try {
        for (const venue of await fetchListing(city, slug)) {
          const venueUrl = venue.url || venue["@id"];
          if (!venueUrl || seenUrls.has(venueUrl)) continue;
          seenUrls.add(venueUrl);

          const article = venueToArticle(venue, fallbackType);
          if (article) scraped.push(article);
        }
        failuresInRow = 0;
      } catch (err) {
        console.log(`    ${city}/${slug} failed: ${err}`);
        failedListings.push(`${city}/${slug}`);
        if (++failuresInRow >= MAX_FAILURES_IN_ROW) throw err;
      }
      await sleep(DELAY_MS);
    }

    console.log(`  ${slug}: ${scraped.length - before} new unique venues`);
  }

  // A venue we didn't see may be in a listing that failed, so keep it for now
  const warnings: string[] = [];
  let articles = scraped;
  if (failedListings.length > 0) {
    articles = keepMissing(scraped, previous);
    warnings.push(
      `could not read ${failedListings.join(", ")}, kept ${articles.length - scraped.length} earlier entries`
    );
  }

  // Stats
  const cities: Record<string, number> = {};
  const types: Record<string, number> = {};
  for (const a of articles) {
    const c = a.venueCity || "(none)";
    cities[c] = (cities[c] || 0) + 1;
    const t = a.venueType || "unknown";
    types[t] = (types[t] || 0) + 1;
  }

  console.log(`\n  Total: ${articles.length} venues`);
  console.log(
    `  Types: ${Object.entries(types)
      .sort((a, b) => b[1] - a[1])
      .map(([t, n]) => `${t} (${n})`)
      .join(", ")}`
  );
  console.log(
    `  Cities: ${Object.entries(cities)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([c, n]) => `${c} (${n})`)
      .join(", ")}`
  );

  return { articles, warnings };
};
