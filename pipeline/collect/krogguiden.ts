/** Krogguiden.se collector. @see docs/pipeline.md */

import { createHash } from "crypto";
import * as cheerio from "cheerio";
import { fetchWithRetry, sleep } from "../utils/fetch.js";
import {
  normalizeVenueName,
  normalizeAddress,
  normalizeCity,
  normalizePriceRange,
} from "../utils/normalize.js";
import type { Article } from "../types.js";
import type { Collector } from "./types.js";

// ─── Config ─────────────────────────────────────────────────────

const BASE_URL = "https://www.krogguiden.se";
const SOURCE_ID = "krogguiden";
const CONCURRENCY = 3;
const MIN_DELAY_MS = 2000;
const MAX_PAGES = 60;

/** Known pages to re-check per run. At ~660 entries, a daily run gets through
 *  all of them in a week and spends about 3 minutes doing so. */
const REFRESH_PER_RUN = 100;
/** How many of those may go to entries that are missing from the listing, so
 *  that they can't crowd out the regular re-checks */
const MAX_UNLISTED_PER_RUN = 50;
/** Give up when at least this many pages were read... */
const MIN_PAGES_TO_JUDGE = 10;
/** ...and more than this share of them failed or claim to be gone */
const MAX_BAD_SHARE = 0.2;
/** The listing must cover this share of known entries to be trusted */
const MIN_LISTING_SHARE = 0.8;

// Site self-promo entries that appear in the venue list URL space
const EXCLUDE_SLUGS = new Set(["annonsera-pa-krogguiden"]);

// ─── Types ──────────────────────────────────────────────────────

interface KrogguidenEntry {
  slug: string;
  name: string;
  address: string;
  postalCode: string;
  city: string;
  region: string;
  priceRange: string;
  cuisine: string;
  image: string;
  rating: number | null;
  url: string;
}

// ─── Phase 1: Discover slugs via AJAX pagination ────────────────

async function fetchAllSlugs(): Promise<{
  slugs: Set<string>;
  complete: boolean;
}> {
  const slugs = new Set<string>();
  let complete = true;

  console.log("  Fetching slugs via AJAX pagination...");
  for (let page = 1; page <= MAX_PAGES; page++) {
    try {
      const res = await fetchWithRetry(`${BASE_URL}/ajax/getMoreListRestaurants`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: `page=${page}&sortOption=2`,
      });
      const html = await res.text();
      if (html.includes("Hoppsan") || !html.trim()) break;

      const $ = cheerio.load(html);
      $('a[href*="/restauranger/view/"]').each((_, el) => {
        const href = $(el).attr("href");
        if (href) {
          const match = href.match(/\/restauranger\/view\/(.+)/);
          if (match) slugs.add(match[1]);
        }
      });

      const numPages = $("[data-numpages]").attr("data-numpages");
      if (page % 10 === 0 || page === 1) {
        console.log(`    Page ${page}/${numPages || "?"} — ${slugs.size} slugs`);
      }
      if (numPages && page >= parseInt(numPages)) break;

      await sleep(500);
    } catch (err) {
      console.log(`    AJAX page ${page} error: ${err}`);
      complete = false;
      break;
    }
  }

  // Secondary: search endpoint for any we missed
  console.log("  Checking search endpoint...");
  await sleep(2000);
  try {
    const searchRes = await fetchWithRetry(`${BASE_URL}/p/search/search?freeText=`);
    const html = await searchRes.text();
    const $ = cheerio.load(html);
    let added = 0;
    $('a[href*="/restauranger/view/"]').each((_, el) => {
      const href = $(el).attr("href");
      if (href) {
        const match = href.match(/\/restauranger\/view\/(.+)/);
        if (match && !slugs.has(match[1])) {
          slugs.add(match[1]);
          added++;
        }
      }
    });
    if (added > 0) console.log(`    Added ${added} slugs from search`);
  } catch {
    console.log("    Search endpoint unavailable, skipping");
  }

  for (const slug of EXCLUDE_SLUGS) slugs.delete(slug);
  console.log(`  Found ${slugs.size} total slugs`);
  return { slugs, complete };
}

// ─── Phase 2: Scrape detail pages via JSON-LD ───────────────────

function parseJsonLd(html: string): Partial<KrogguidenEntry> | null {
  const $ = cheerio.load(html);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let restaurantData: Record<string, any> | null = null;
  let ratingValue: string | null = null;

  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const json = $(el).html();
      if (!json) return;
      const parsed = JSON.parse(json);

      const items = Array.isArray(parsed) ? parsed : parsed["@graph"] ? parsed["@graph"] : [parsed];

      for (const item of items) {
        if (item["@type"] === "Review" && item.itemReviewed) {
          const reviewed = item.itemReviewed;
          if (
            ["Restaurant", "FoodEstablishment", "LocalBusiness", "BarOrPub"].includes(
              reviewed["@type"]
            )
          ) {
            restaurantData = reviewed;
          }
        }
        if (item["@type"] === "AggregateRating") {
          ratingValue = item.ratingValue;
        }
        if (
          ["Restaurant", "FoodEstablishment", "LocalBusiness", "BarOrPub"].includes(item["@type"])
        ) {
          restaurantData = item;
        }
      }
    } catch {
      // Invalid JSON-LD
    }
  });

  if (!restaurantData) return null;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rd = restaurantData as Record<string, any>;
  const address = rd.address || {};
  const image = rd.image;
  const imageUrl = typeof image === "string" ? image : image?.url || "";

  return {
    name: rd.name || "",
    address: address.streetAddress || "",
    postalCode: (address.postalCode || "").replace(/\s/g, "").trim(),
    city: address.addressLocality || "",
    region: address.addressRegion || "",
    priceRange: rd.priceRange || "",
    cuisine: (rd.servesCuisine || "").replace(/,\s*$/, ""),
    image: imageUrl,
    rating: ratingValue ? parseFloat(ratingValue) : null,
  };
}

type DetailResult =
  | { kind: "entry"; entry: KrogguidenEntry }
  /** The page is gone: 404, 410 or a redirect to somewhere else */
  | { kind: "gone" }
  /** The page exists but doesn't describe a restaurant with an address */
  | { kind: "not_a_restaurant" }
  | { kind: "error" };

async function scrapeDetail(slug: string): Promise<DetailResult> {
  try {
    const url = `${BASE_URL}/restauranger/view/${slug}`;
    const res = await fetchWithRetry(url, { allowStatus: [404, 410] });
    if (res.status === 404 || res.status === 410) return { kind: "gone" };
    if (res.redirected && !res.url.includes("/restauranger/view/")) {
      return { kind: "gone" };
    }

    const parsed = parseJsonLd(await res.text());
    const address = parsed?.address?.trim();
    if (!parsed?.name || !address) return { kind: "not_a_restaurant" };

    return {
      kind: "entry",
      entry: {
        slug,
        name: parsed.name,
        address,
        postalCode: parsed.postalCode || "",
        city: parsed.city || "",
        region: parsed.region || "",
        priceRange: parsed.priceRange || "",
        cuisine: parsed.cuisine || "",
        image: parsed.image || "",
        rating: parsed.rating ?? null,
        url,
      },
    };
  } catch (err) {
    console.log(`    Failed to scrape ${slug}: ${err}`);
    return { kind: "error" };
  }
}

// ─── Concurrency-limited parallel processing ───────────────────

async function parallelScrape(
  slugs: string[],
  onResult: (slug: string, result: DetailResult) => void
): Promise<void> {
  let nextIndex = 0;
  let lastStartTime = 0;
  let completed = 0;

  async function worker(): Promise<void> {
    while (nextIndex < slugs.length) {
      const index = nextIndex++;

      // Enforce minimum delay between starts
      const now = Date.now();
      const elapsed = now - lastStartTime;
      if (elapsed < MIN_DELAY_MS) {
        await sleep(MIN_DELAY_MS - elapsed);
      }
      lastStartTime = Date.now();

      const slug = slugs[index];
      onResult(slug, await scrapeDetail(slug));
      completed++;
      if (completed % 25 === 0 || completed === slugs.length) {
        console.log(`    [${completed}/${slugs.length}]`);
      }
    }
  }

  const workers: Promise<void>[] = [];
  for (let i = 0; i < Math.min(CONCURRENCY, slugs.length); i++) {
    workers.push(worker());
  }
  await Promise.all(workers);
}

// ─── Convert to Article ────────────────────────────────────────

function makeId(slug: string): string {
  return createHash("sha256").update(`${SOURCE_ID}:${slug}`).digest("hex").slice(0, 12);
}

function entryToArticle(entry: KrogguidenEntry): Article {
  const cuisine = entry.cuisine
    ? entry.cuisine
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean)
    : undefined;

  return {
    id: makeId(entry.slug),
    sourceId: SOURCE_ID,
    url: entry.url,
    title: entry.name,
    publishedAt: "",
    contentType: "review",
    bodyText: "",

    venueType: "restaurant",
    venueName: normalizeVenueName(entry.name),
    venueAddress: normalizeAddress(entry.address),
    venueCity: normalizeCity(entry.city),

    score: entry.rating && entry.rating > 0 ? entry.rating : undefined,
    priceRange: normalizePriceRange(entry.priceRange),
    cuisine,
    tags: entry.region ? [entry.region] : undefined,

    collectedAt: new Date().toISOString(),
  };
}

// ─── Main collector ────────────────────────────────────────────

function slugOf(article: Article): string {
  return article.url.split("/restauranger/view/")[1] ?? "";
}

/**
 * Reads new entries, plus the known ones that were checked longest ago, so
 * that closures and new ratings show up without reading every page each run.
 * `collectedAt` on an article says when its page was last checked.
 */
export const collectKrogguiden: Collector = async ({ previous, force }) => {
  console.log("=== Krogguiden.se ===\n");

  const bySlug = new Map(previous.map((a) => [slugOf(a), a]));
  console.log(`  Loaded ${bySlug.size} existing articles`);

  // Phase 1: Discover slugs
  const { slugs: listed, complete } = await fetchAllSlugs();
  if (listed.size === 0) throw new Error("Krogguiden listed no restaurants");

  const listingIsReliable = complete && listed.size >= bySlug.size * MIN_LISTING_SHARE;
  const isUnlisted = (slug: string) => listingIsReliable && !listed.has(slug);

  // Phase 2: Pick pages. Entries that left the listing may have closed, so
  // some of them go first, then the ones checked longest ago.
  const fresh = [...listed].filter((slug) => !bySlug.has(slug));
  const oldestFirst = [...bySlug]
    .sort(([, a], [, b]) => a.collectedAt.localeCompare(b.collectedAt))
    .map(([slug]) => slug);
  const unlisted = oldestFirst.filter(isUnlisted).slice(0, MAX_UNLISTED_PER_RUN);
  const refresh = [...new Set([...unlisted, ...oldestFirst])].slice(
    0,
    force ? undefined : REFRESH_PER_RUN
  );
  console.log(`\n  New: ${fresh.length}, re-checking: ${refresh.length}\n`);

  // Phase 3: Scrape detail pages
  const closed: string[] = [];
  let failed = 0;
  let bad = 0;
  let added = 0;

  await parallelScrape([...fresh, ...refresh], (slug, result) => {
    const known = bySlug.get(slug);

    if (result.kind === "entry") {
      if (!known) added++;
      bySlug.set(slug, entryToArticle(result.entry));
      return;
    }
    if (result.kind === "error") failed++;
    // New slugs without restaurant data are normal, known ones aren't
    if (!known) return;
    bad++;

    const closedForGood =
      result.kind === "gone" || (result.kind === "not_a_restaurant" && isUnlisted(slug));
    if (closedForGood) {
      closed.push(known.venueName);
      bySlug.delete(slug);
    } else if (result.kind === "not_a_restaurant") {
      // Checked, so it goes to the back of the queue. Errors stay in front.
      bySlug.set(slug, { ...known, collectedAt: new Date().toISOString() });
    }
  });

  // One venue closing is news. Many at once means the site is blocking us or
  // has changed. The general drop check can't see this, because one run only
  // covers a small part of the entries.
  if (refresh.length >= MIN_PAGES_TO_JUDGE && bad > refresh.length * MAX_BAD_SHARE) {
    throw new Error(`${bad} of ${refresh.length} known pages could not be read or were gone`);
  }

  const warnings: string[] = [];
  if (!listingIsReliable) {
    warnings.push(`the listing was incomplete (${listed.size} entries), new venues may be missing`);
  }
  if (failed > 0) warnings.push(`${failed} pages could not be read`);
  if (closed.length > 0) warnings.push(`removed as closed: ${closed.join(", ")}`);

  const articles = [...bySlug.values()];

  // Stats
  const withScore = articles.filter((a) => a.score && a.score > 0).length;
  const cities: Record<string, number> = {};
  for (const a of articles) {
    const c = a.venueCity || "(none)";
    cities[c] = (cities[c] || 0) + 1;
  }
  const prices: Record<string, number> = {};
  for (const a of articles) {
    const p = a.priceRange || "(none)";
    prices[p] = (prices[p] || 0) + 1;
  }

  console.log(`\n  Total: ${articles.length} restaurants (${added} new)`);
  console.log(`  With score: ${withScore}`);
  console.log(
    `  Cities: ${Object.entries(cities)
      .sort((a, b) => b[1] - a[1])
      .map(([c, n]) => `${c} (${n})`)
      .join(", ")}`
  );
  console.log(
    `  Prices: ${Object.entries(prices)
      .sort((a, b) => b[1] - a[1])
      .map(([p, n]) => `${p} (${n})`)
      .join(", ")}`
  );

  return { articles, warnings };
};
