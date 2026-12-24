/** Helpers for reusing the last good data when a scrape is incomplete. */

import type { Article } from "../types.js";

/** Index articles by URL, the stable key across runs. */
export function byUrl(articles: Article[]): Map<string, Article> {
  return new Map(articles.map((a) => [a.url, a]));
}

const DETAIL_FIELDS = [
  "bodyText",
  "enrichedAt",
  "venueAddress",
  "venueCity",
  "cuisine",
  "priceRange",
  "lat",
  "lng",
] as const satisfies readonly (keyof Article)[];

/** Fill fields the scrape left empty with what we knew before. Ratings are
 *  left out on purpose: a rating that disappears is news, not a gap. */
export function fillFromPrevious(article: Article, previous: Article | undefined): Article {
  if (!previous) return article;
  const filled: Record<string, unknown> = { ...article };
  for (const field of DETAIL_FIELDS) {
    const value = filled[field];
    if (value == null || value === "") filled[field] = previous[field];
  }
  return filled as Article;
}

/** Add the previous articles that a partly failed scrape didn't return. */
export function keepMissing(fresh: Article[], previous: Article[]): Article[] {
  const found = new Set(fresh.map((a) => a.url));
  return [...fresh, ...previous.filter((a) => !found.has(a.url))];
}
