/** Compares a scrape with the last good data. @see docs/pipeline.md */

import type { Article } from "../types.js";

/** Largest share of entries a source may lose in one run. Between March and
 *  May 2026 normal runs lost at most 2.6%, broken ones 76% or more. */
export const MAX_DROP = 0.1;

/** Groups smaller than this swing too much for a percentage to mean anything */
const MIN_GROUP = 20;

export type ArticleChanges = {
  added: number;
  removed: number;
  ratingChanged: number;
};

const hasRating = (a: Article) => (a.score ?? 0) > 0;
const hasSubScores = (a: Article) => Object.values(a.explicitSubScores ?? {}).some((n) => n > 0);

/** What must not shrink suddenly. A broken parser often keeps the number of
 *  entries but loses a field, so the fields the score uses are counted too. */
function countGroups(articles: Article[]): Map<string, number> {
  const groups = new Map<string, number>();
  const add = (name: string) => groups.set(name, (groups.get(name) ?? 0) + 1);

  for (const a of articles) {
    add("entries");
    if (hasRating(a)) add("entries with a rating");
    if (hasSubScores(a)) add("entries with sub-scores");
    if (a.tags?.length) add("entries with tags");
    if (a.venueAddress) add("entries with an address");
    if (a.venueType) add(`${a.venueType} entries`);
  }
  return groups;
}

/** Returns the reasons not to trust `next`, or an empty list if it looks fine. */
export function findSuspiciousDrops(previous: Article[], next: Article[]): string[] {
  if (next.length === 0) return ["the scrape returned no entries"];

  const problems: string[] = [];
  const after = countGroups(next);
  for (const [name, before] of countGroups(previous)) {
    const now = after.get(name) ?? 0;
    if (before >= MIN_GROUP && now < before * (1 - MAX_DROP)) {
      problems.push(`${name} fell from ${before} to ${now}`);
    }
  }

  // The total can hold steady while the entries themselves are swapped out
  const { removed } = compareArticles(previous, next);
  if (previous.length >= MIN_GROUP && removed > previous.length * MAX_DROP) {
    problems.push(`${removed} of ${previous.length} known entries are missing`);
  }
  return problems;
}

export function compareArticles(previous: Article[], next: Article[]): ArticleChanges {
  const before = new Map(previous.map((a) => [a.url, a]));
  const after = new Set(next.map((a) => a.url));
  const rating = (a: Article) =>
    JSON.stringify([a.score ?? null, a.explicitSubScores ?? null, a.tags ?? null]);

  let added = 0;
  let ratingChanged = 0;
  for (const a of next) {
    const old = before.get(a.url);
    if (!old) added++;
    else if (rating(old) !== rating(a)) ratingChanged++;
  }
  return {
    added,
    removed: previous.filter((a) => !after.has(a.url)).length,
    ratingChanged,
  };
}
