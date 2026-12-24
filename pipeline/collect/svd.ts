/** SvD Krogguiden collector. @see docs/pipeline.md */

import { createHash } from "crypto";
import * as cheerio from "cheerio";
import { fetchWithRetry, sleep } from "../utils/fetch.js";
import { normalizeAddress, normalizeVenueName, normalizePriceRange } from "../utils/normalize.js";
import type { Article } from "../types.js";
import type { Collector } from "./types.js";

// ─── Config ─────────────────────────────────────────────────────

const API_URL = "https://www.svd.se/api/topic-backfill/story/krogguiden";
const PAGE_SIZE = 50;
const MAX_PAGES = 100;
/** Give up on the source after this many failed articles in a row */
const MAX_FAILURES_IN_ROW = 5;
const MIN_STUBS_TO_SUSPECT = 3;

// ─── Helpers ────────────────────────────────────────────────────

function articleId(url: string): string {
  return createHash("sha256").update(`svd-review:${url}`).digest("hex").slice(0, 16);
}

function now(): string {
  return new Date().toISOString();
}

/** Extract pre-paywall article text from HTML */
function extractArticleText(html: string): string {
  const $ = cheerio.load(html);
  const paragraphs: string[] = [];
  $("article p, .article__body p, [class*='article'] p").each((_, el) => {
    const text = $(el).text().trim();
    if (text.length > 20 && !text.includes("Redan prenumerant") && !text.includes("Logga in för")) {
      paragraphs.push(text);
    }
  });
  return paragraphs.join("\n\n");
}

// ─── Discovery ──────────────────────────────────────────────────

async function discoverArticleUrls(): Promise<string[]> {
  console.log("  Discovering articles via API...");
  const urls = new Set<string>();

  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await fetchWithRetry(
      `${API_URL}?limit=${PAGE_SIZE}&offset=${page * PAGE_SIZE}&variant=grid`
    );
    const html = await res.text();

    const pageUrls = (html.match(/svd\.se\/a\/[^"<>\s]+/g) ?? [])
      .map((m) => `https://www.${m}`)
      .filter((url) => url.includes("recension") || url.includes("krog"));

    // Also stops if the API starts to ignore the offset and repeats itself
    const before = urls.size;
    for (const url of pageUrls) urls.add(url);
    if (urls.size === before) break;

    console.log(`    Page ${page + 1}: ${urls.size} URLs so far`);
    await sleep(500);
  }

  if (urls.size === 0) throw new Error("SvD listed no reviews");
  console.log(`  Discovered ${urls.size} review URLs`);
  return [...urls];
}

// ─── JSON-LD Parsing ────────────────────────────────────────────

interface ParsedReview {
  name: string;
  address: string;
  priceRange: string;
  score: number | null;
  publishedAt: string;
}

function parseJsonLd(html: string): ParsedReview | null {
  const $ = cheerio.load(html);

  let reviewData: Record<string, unknown> | null = null;

  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const json = $(el).html();
      if (!json) return;
      const parsed = JSON.parse(json);
      if (parsed["@type"] === "Review" && parsed.itemReviewed) {
        reviewData = parsed;
      }
    } catch {
      // Invalid JSON-LD
    }
  });

  if (!reviewData) return null;

  const restaurant = (reviewData as Record<string, unknown>).itemReviewed as Record<
    string,
    unknown
  >;
  const rating = (reviewData as Record<string, unknown>).reviewRating as Record<string, unknown>;

  if (!restaurant || restaurant["@type"] !== "Restaurant") return null;

  return {
    name: normalizeVenueName((restaurant.name as string) || ""),
    address: normalizeAddress((restaurant.address as string) || ""),
    priceRange: normalizePriceRange((restaurant.servesCuisine as string) || ""),
    score: (rating?.ratingValue as number) ?? null,
    publishedAt: ((reviewData as Record<string, unknown>).datePublished as string) || "",
  };
}

// ─── Main Collector ─────────────────────────────────────────────

export const collectSvdReviews: Collector = async ({ previous }) => {
  console.log("\n=== SvD Krogguiden ===\n");

  const existingUrls = new Set(previous.map((a) => a.url));
  console.log(`  Existing: ${previous.length} articles`);

  // Discover all article URLs
  const allUrls = await discoverArticleUrls();

  // Filter to new articles only
  const newUrls = allUrls.filter((url) => !existingUrls.has(url));
  console.log(`  New articles to scrape: ${newUrls.length}`);

  const added: Article[] = [];
  let scraped = 0;
  let skipped = 0;
  let failed = 0;
  let failuresInRow = 0;

  for (let i = 0; i < newUrls.length; i++) {
    const url = newUrls[i];
    console.log(`  [${i + 1}/${newUrls.length}] ${url.split("/").pop()?.slice(0, 50)}`);

    try {
      const res = await fetchWithRetry(url);
      const html = await res.text();
      const parsed = parseJsonLd(html);

      const bodyText = extractArticleText(html);

      if (parsed?.name) {
        added.push({
          id: articleId(url),
          sourceId: "svd-review",
          url,
          title: parsed.name,
          publishedAt: parsed.publishedAt,
          contentType: "review",
          bodyText,
          venueName: parsed.name,
          venueAddress: parsed.address || undefined,
          score: parsed.score ?? undefined,
          priceRange: parsed.priceRange || undefined,
          collectedAt: now(),
          enrichedAt: now(),
        });
        scraped++;
      } else {
        // Save non-review articles too so they aren't re-scraped on next run.
        // Extract title from og:title meta tag.
        const $ = cheerio.load(html);
        const ogTitle = $('meta[property="og:title"]').attr("content") || "";
        const publishedAt = $('meta[property="article:published_time"]').attr("content") || "";
        const isReview = url.includes("recension");

        added.push({
          id: articleId(url),
          sourceId: "svd-review",
          url,
          title: ogTitle || url.split("/").pop()?.replace(/-/g, " ") || "",
          publishedAt,
          contentType: isReview ? "review" : "listing",
          bodyText,
          venueName: "",
          collectedAt: now(),
        });
        skipped++;
        console.log(`    → No JSON-LD (saved as ${isReview ? "review" : "listing"})`);
      }
      failuresInRow = 0;
    } catch (err) {
      console.log(`    → Error: ${err}`);
      failed++;
      if (++failuresInRow >= MAX_FAILURES_IN_ROW) {
        console.log("    Too many failures in a row, leaving the rest");
        break;
      }
    }

    await sleep(1500);
  }

  const warnings: string[] = [];
  if (failed > 0) {
    // They aren't saved, so the next run tries them again
    warnings.push(`${failed} new articles could not be read`);
  }
  // Saved stubs are never fetched again. If every new review lacks its data,
  // SvD has probably changed its pages, so don't write the reviews off.
  const stubs = added.filter((a) => a.contentType === "review" && !a.venueName);
  const formatChanged = scraped === 0 && stubs.length >= MIN_STUBS_TO_SUSPECT;
  if (formatChanged) {
    warnings.push(
      `none of ${stubs.length} new reviews had rating data, the page format may have changed`
    );
  }
  const articles = [
    ...previous,
    ...(formatChanged ? added.filter((a) => !stubs.includes(a)) : added),
  ];

  console.log(`\n  Total SvD articles: ${articles.length}`);
  console.log(`    New with JSON-LD: ${scraped}`);
  console.log(`    New without JSON-LD: ${skipped}`);
  console.log(`    Failed: ${failed}`);

  return { articles, warnings };
};
