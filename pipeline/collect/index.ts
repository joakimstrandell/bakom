/** Collect CLI entry point. @see docs/pipeline.md */

import { parseArgs as parseNodeArgs } from "util";
import { collectWhiteGuideEntries, collectWhiteGuideNews } from "./whiteguide.js";
import { collectDnReviews } from "./dn.js";
import { collectSvdReviews } from "./svd.js";
import { collectMichelin } from "./michelin.js";
import { collectDi } from "./di.js";
import { collectKrogguiden } from "./krogguiden.js";
import { collectFalstaff } from "./falstaff.js";
import { collectThatsup } from "./thatsup.js";
import { getSources, getSourceIds } from "../sources/registry.js";
import { loadArticles, loadData, saveArticles, saveData } from "../utils/save.js";
import { formatReport, runCollectors, type CollectReport } from "./run.js";
import type { Collector } from "./types.js";
import {
  normalizeAddress,
  normalizeVenueName,
  normalizePriceRange,
  normalizeCity,
  isCityHeader,
} from "../utils/normalize.js";
import type { Article, SubArticle } from "../types.js";

// ─── Source collector registry ──────────────────────────────────

const COLLECTORS: Record<string, Collector> = {
  "whiteguide-review": collectWhiteGuideEntries,
  "whiteguide-news": collectWhiteGuideNews,
  "dn-review": collectDnReviews,
  "svd-review": collectSvdReviews,
  michelin: collectMichelin,
  di: collectDi,
  krogguiden: collectKrogguiden,
  falstaff: collectFalstaff,
  thatsup: collectThatsup,
};

const REPORT_FILE = "collect-report.json";
const FORCE_TIME_LIMIT_MS = 6 * 60 * 60 * 1000;

/** The report is only history, so a damaged one must not stop the run */
function loadPreviousReport(): CollectReport | null {
  try {
    return loadData<CollectReport>(REPORT_FILE);
  } catch (err) {
    console.log(`  Ignoring unreadable ${REPORT_FILE}: ${err}`);
    return null;
  }
}

// ─── Re-normalize existing data ─────────────────────────────────

/** Normalize a single article's fields in-place */
function normalizeArticle(a: Article): Article {
  if (a.venueName) a.venueName = normalizeVenueName(a.venueName);
  if (a.venueAddress) a.venueAddress = normalizeAddress(a.venueAddress);
  if (a.venueCity) a.venueCity = normalizeCity(a.venueCity);
  if (a.priceRange) a.priceRange = normalizePriceRange(a.priceRange);

  // Normalize sub-articles (DN listings)
  if (a.subArticles) {
    a.subArticles = a.subArticles
      .filter((sub: SubArticle) => !isCityHeader(sub.venueName))
      .map((sub: SubArticle) => ({
        ...sub,
        venueName: normalizeVenueName(sub.venueName),
        venueAddress: sub.venueAddress ? normalizeAddress(sub.venueAddress) : undefined,
        venueCity: sub.venueCity ? normalizeCity(sub.venueCity) : undefined,
        priceRange: sub.priceRange ? normalizePriceRange(sub.priceRange) : undefined,
      }));
  }

  return a;
}

function renormalize(id: string): void {
  const file = `${id}.json`;
  const articles = loadArticles<Article[]>(file);
  if (!articles?.length) {
    console.log(`  ${file}: no data, skipping`);
    return;
  }

  let changes = 0;
  for (const a of articles) {
    const before = JSON.stringify(a);
    normalizeArticle(a);
    if (JSON.stringify(a) !== before) changes++;
  }

  if (changes > 0) {
    saveArticles(file, articles);
    console.log(`  ${file}: normalized ${changes}/${articles.length} articles`);
  } else {
    console.log(`  ${file}: ${articles.length} articles, no changes needed`);
  }
}

/** Apply the current normalizers to sources that weren't updated too */
function renormalizeAll(): void {
  console.log("pipeline: re-normalizing existing data...\n");
  for (const id of Object.keys(COLLECTORS)) {
    try {
      renormalize(id);
    } catch (err) {
      console.log(`  ${id}.json: could not normalize: ${err}`);
    }
  }
  console.log("");
}

// ─── CLI ────────────────────────────────────────────────────────

function parseArgs() {
  const { values } = parseNodeArgs({
    options: {
      source: { type: "string" },
      force: { type: "boolean", default: false },
      "skip-normalize": { type: "boolean", default: false },
      "accept-drop": { type: "string", multiple: true, default: [] },
    },
  });
  const validIds = getSourceIds();
  for (const id of [values.source, ...values["accept-drop"]]) {
    if (id !== undefined && !validIds.includes(id)) {
      throw new Error(`Unknown source "${id}". Valid: ${validIds.join(", ")}`);
    }
  }
  return values;
}

async function main() {
  const args = parseArgs();
  const sourceIds = args.source ? [args.source] : getSources().map((s) => s.id);

  // Naming a source is a deliberate choice, a full run may be a schedule
  const skip = args.source
    ? {}
    : Object.fromEntries(getSources().flatMap((s) => (s.manualOnly ? [[s.id, s.manualOnly]] : [])));

  console.log(`pipeline: collecting ${sourceIds.length} source(s)...\n`);

  const report = await runCollectors({
    sourceIds,
    collectors: COLLECTORS,
    skip,
    force: args.force,
    // Reading every page of a source can take hours at the pace sites ask for
    timeLimitMs: args.force ? FORCE_TIME_LIMIT_MS : undefined,
    acceptDrop: args["accept-drop"],
    previousReport: loadPreviousReport(),
    load: (id) => loadArticles<Article[]>(`${id}.json`),
    save: (id, articles) => saveArticles(`${id}.json`, articles),
    normalize: args["skip-normalize"] ? undefined : normalizeArticle,
  });

  if (!args["skip-normalize"]) renormalizeAll();
  saveData(REPORT_FILE, report);

  const ran = report.sources.filter((s) => sourceIds.includes(s.id));
  console.log(`\n${formatReport(ran)}`);

  // The run is complete and the data is usable either way. The exit code tells
  // a scheduler that someone should look at the report. Exit now, because a
  // collector that hit its time limit may still be waiting on something.
  const needsAttention = ran.some((s) => s.status === "failed" || s.status === "rejected");
  process.exit(needsAttention ? 1 : 0);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(2);
});
