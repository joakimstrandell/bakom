/** DN Krogkommissionen collector. @see docs/pipeline.md */

import { createHash } from "crypto";
import * as cheerio from "cheerio";
import { fetchWithRetry, sleep } from "../utils/fetch.js";
import { normalizeVenueName } from "../utils/normalize.js";
import type { Article } from "../types.js";
import type { Collector } from "./types.js";

// ─── Config ─────────────────────────────────────────────────────

const RSS_URL = "https://www.dn.se/rss/om/krogkommissionen/";
const CUTOFF_DATE = "2025-01-01T00:00:00.000Z";

// ─── Helpers ────────────────────────────────────────────────────

function articleId(url: string): string {
  return createHash("sha256").update(`dn-review:${url}`).digest("hex").slice(0, 16);
}

function now(): string {
  return new Date().toISOString();
}

/** Try to extract a single restaurant name from DN title.
 *  Pattern: "Restaurangnamn: Rubriktext" → "Restaurangnamn"
 *  Returns null for multi-venue, editorial, or news titles. */
function extractRestaurantName(title: string): string | null {
  // These colon-prefixes are NOT restaurant names
  const falseNamePatterns = [
    /^krogkommissionen/i,
    /^elin\s+peters/i,
    /^studio\s+dn/i,
    /^kk\s+tipsar/i,
    /^veckans/i,
  ];

  // Extract name before colon
  const colonMatch = title.match(/^([^:]+):/);
  if (!colonMatch) return null;

  const name = colonMatch[1].trim();

  // Validate: must be reasonable length
  if (name.length <= 2 || name.length >= 50) return null;

  // Check against false-name patterns
  for (const pattern of falseNamePatterns) {
    if (pattern.test(name)) return null;
  }

  return name;
}

// ─── RSS Discovery ──────────────────────────────────────────────

interface RssItem {
  url: string;
  title: string;
  publishedAt: string;
}

async function fetchRssArticles(): Promise<RssItem[]> {
  console.log("  Fetching RSS feed...");
  const res = await fetchWithRetry(RSS_URL);
  const xml = await res.text();
  const $ = cheerio.load(xml, { xmlMode: true });

  const items: RssItem[] = [];

  $("item").each((_, el) => {
    const url = $(el).find("link").text().trim();
    const title = $(el).find("title").text().trim();
    const pubDate = $(el).find("pubDate").text().trim();
    // RSS date format: "Fri, 13 Mar 2026 15:15:17 +0100"
    const date = new Date(pubDate);

    if (url.includes("/kultur/") && !isNaN(date.getTime())) {
      items.push({ url, title, publishedAt: date.toISOString() });
    }
  });

  // The feed always lists recent articles, so none means that we can't read it
  if (items.length === 0) throw new Error("The DN feed had no articles");

  console.log(`  RSS: ${items.length} articles`);
  return items;
}

// ─── Public Metadata Scraping ───────────────────────────────────

/** Title and date only. DN's text is copyrighted and mostly paywalled, and
 *  neither the app nor the score uses it, so it isn't stored. */
async function scrapePublicMetadata(url: string): Promise<{ title: string; publishedAt: string }> {
  const res = await fetchWithRetry(url);
  const html = await res.text();
  const $ = cheerio.load(html);

  const ogTitle = $('meta[property="og:title"]').attr("content") || "";
  const publishedAt = $('meta[property="article:published_time"]').attr("content") || "";

  return { title: ogTitle, publishedAt };
}

// ─── Main Collector ─────────────────────────────────────────────

export const collectDnReviews: Collector = async ({ previous }) => {
  console.log("\n=== DN Krogkommissionen ===\n");
  console.log(`  Existing: ${previous.length} articles`);

  const knownUrls = new Set(previous.map((a) => a.url));
  const newItems = (await fetchRssArticles()).filter(
    (item) => !knownUrls.has(item.url) && item.publishedAt >= CUTOFF_DATE
  );
  console.log(`  New articles: ${newItems.length}`);

  const articles: Article[] = [...previous];
  const warnings: string[] = [];

  for (const [i, item] of newItems.entries()) {
    const restaurantName = extractRestaurantName(item.title);
    console.log(`  [${i + 1}/${newItems.length}] ${item.title.slice(0, 60)}`);
    if (!restaurantName) {
      console.log(`    → listing (multi-venue / editorial)`);
    }

    // The feed already has a title and a date, so a failed page is no loss
    const meta = await scrapePublicMetadata(item.url).catch((err) => {
      warnings.push(`used feed data only: ${err.message}`);
      return null;
    });

    articles.push({
      id: articleId(item.url),
      sourceId: "dn-review",
      url: item.url,
      title: meta?.title || item.title,
      publishedAt: meta?.publishedAt || item.publishedAt,
      contentType: restaurantName ? "review" : "listing",
      bodyText: "",
      venueName: restaurantName ? normalizeVenueName(restaurantName) : "",
      // Behind the paywall, added by /enrich-quotes --source dn:
      // score, venueAddress, venueCity, priceRange, subArticles
      collectedAt: now(),
    });

    await sleep(1500);
  }

  const waiting = articles.filter((a) => !a.enrichedAt).length;
  if (waiting > 0) {
    warnings.push(
      `${waiting} articles have no score yet, run /enrich-quotes --source dn while logged in`
    );
  }

  return { articles, warnings };
};
