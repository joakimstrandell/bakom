/** Runs collectors so that no single source can stop the run or replace good
 *  data with bad. @see docs/pipeline.md */

import type { Article } from "../types.js";
import { withDeadline } from "../utils/fetch.js";
import { compareArticles, findSuspiciousDrops, type ArticleChanges } from "../utils/guard.js";
import type { Collector } from "./types.js";

// ─── Report ─────────────────────────────────────────────────────

export type SourceStatus =
  /** New data saved */
  | "updated"
  /** Not contacted, last good data kept (needs a person) */
  | "not_refreshed"
  /** The collector failed, last good data kept */
  | "failed"
  /** The result looked wrong, last good data kept */
  | "rejected";

export type SourceReport = {
  id: string;
  status: SourceStatus;
  /** Entries in the data now in use */
  entries: number;
  /** Why the data wasn't updated */
  reason?: string;
  warnings: string[];
  changes?: ArticleChanges;
  /** When this source last delivered data we accepted */
  lastSuccessAt: string | null;
  durationMs: number;
};

export type CollectReport = {
  startedAt: string;
  finishedAt: string;
  sources: SourceReport[];
};

// ─── Run ────────────────────────────────────────────────────────

/** Warn when a source has gone this long without fresh data */
const STALE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
const SOURCE_TIME_LIMIT_MS = 60 * 60 * 1000;

export type RunOptions = {
  sourceIds: string[];
  collectors: Record<string, Collector>;
  force?: boolean;
  /** Sources not to contact in this run, with the reason */
  skip?: Record<string, string>;
  /** Sources whose result is saved even if it looks like a suspicious drop */
  acceptDrop?: string[];
  timeLimitMs?: number;
  previousReport?: CollectReport | null;
  load: (id: string) => Article[] | null;
  save: (id: string, articles: Article[]) => void;
  normalize?: (article: Article) => Article;
};

export async function runCollectors(options: RunOptions): Promise<CollectReport> {
  const startedAt = new Date().toISOString();
  const sources: SourceReport[] = [];
  for (const id of options.sourceIds) {
    sources.push(await runSource(id, options));
  }

  // Sources left out of this run keep their earlier entry
  const ran = new Set(options.sourceIds);
  const untouched = (options.previousReport?.sources ?? []).filter(
    (s) => !ran.has(s.id) && s.id in options.collectors
  );
  return {
    startedAt,
    finishedAt: new Date().toISOString(),
    sources: [...sources, ...untouched],
  };
}

async function runSource(id: string, options: RunOptions): Promise<SourceReport> {
  const start = Date.now();
  let previous: Article[] = [];
  let lastSuccessAt =
    options.previousReport?.sources.find((s) => s.id === id)?.lastSuccessAt ?? null;

  const finish = (
    status: SourceStatus,
    entries: number,
    details: Partial<SourceReport> = {}
  ): SourceReport => {
    const warnings = [...(details.warnings ?? [])];
    const age = lastSuccessAt ? Math.floor((Date.now() - Date.parse(lastSuccessAt)) / DAY_MS) : 0;
    if (age >= STALE_DAYS) warnings.push(`data is ${age} days old`);
    return {
      id,
      status,
      entries,
      ...details,
      warnings,
      lastSuccessAt,
      durationMs: Date.now() - start,
    };
  };

  try {
    previous = options.load(id) ?? [];
    lastSuccessAt ??= newestCollectedAt(previous);

    const skipReason = options.skip?.[id];
    if (skipReason) {
      return finish("not_refreshed", previous.length, { reason: skipReason });
    }

    const collector = options.collectors[id];
    if (!collector) throw new Error("No collector for this source");

    const result = await withDeadline(
      options.timeLimitMs ?? SOURCE_TIME_LIMIT_MS,
      // Collectors get their own copy, so they can't alter what we compare with
      () =>
        collector({
          previous: structuredClone(previous),
          force: options.force ?? false,
        })
    );
    const { warnings } = result;

    if (result.notRefreshed) {
      return finish("not_refreshed", previous.length, {
        reason: result.notRefreshed,
        warnings,
      });
    }

    const articles = options.normalize ? result.articles.map(options.normalize) : result.articles;

    const problems = findSuspiciousDrops(previous, articles);
    // An empty result is never worth saving, whatever the flags say
    const accepted = articles.length > 0 && options.acceptDrop?.includes(id);
    if (problems.length > 0 && !accepted) {
      return finish("rejected", previous.length, {
        reason: problems.join("; "),
        warnings,
      });
    }

    options.save(id, articles);
    lastSuccessAt = new Date().toISOString();
    return finish("updated", articles.length, {
      warnings,
      changes: compareArticles(previous, articles),
    });
  } catch (err) {
    return finish("failed", previous.length, {
      reason: err instanceof Error ? err.message : String(err),
    });
  }
}

function newestCollectedAt(articles: Article[]): string | null {
  return articles.reduce<string | null>(
    (max, a) => (max === null || a.collectedAt > max ? a.collectedAt : max),
    null
  );
}

// ─── Summary ────────────────────────────────────────────────────

const STATUS_LABEL: Record<SourceStatus, string> = {
  updated: "updated",
  not_refreshed: "NOT REFRESHED, kept old data",
  failed: "FAILED, kept old data",
  rejected: "REJECTED, kept old data",
};

export function formatReport(sources: SourceReport[]): string {
  const width = Math.max(...sources.map((s) => s.id.length));
  const lines = ["=== Collection report ===", ""];
  for (const s of sources) {
    const changes = s.changes
      ? ` (+${s.changes.added} −${s.changes.removed}, ${s.changes.ratingChanged} new ratings)`
      : "";
    lines.push(
      `  ${s.id.padEnd(width)}  ${STATUS_LABEL[s.status]}: ${s.entries} entries${changes}`
    );
    if (s.reason) lines.push(`  ${" ".repeat(width)}  ↳ ${s.reason}`);
    for (const w of s.warnings) {
      lines.push(`  ${" ".repeat(width)}  ⚠ ${w}`);
    }
  }
  return lines.join("\n");
}
