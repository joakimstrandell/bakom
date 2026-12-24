/** Publish CLI entry point. @see docs/pipeline.md */

import { createHash } from "crypto";
import { basename } from "path";
import type { Article } from "../types.js";
import type { Venue } from "../merge/venue.js";
import type { EnrichedVenue, GoogleLookupCache, KnownMerge } from "../refine/google.js";
import { listArticleFiles, loadArticles, loadData } from "../utils/save.js";
import { migrate, withDatabase } from "./client.js";
import { publish, type PipelineData } from "./publish.js";

function loadPipelineData(): PipelineData {
  const merged = loadData<Venue[]>("venues-merged.json");
  const refined = loadData<{ sourceHash: string; venues: EnrichedVenue[] }>("venues-refined.json");
  if (!merged || !refined) {
    throw new Error("No venues to publish. Run pipeline:merge and pipeline:refine first.");
  }
  // Same hash as the refine step stores.
  const mergedHash = createHash("sha256").update(JSON.stringify(merged)).digest("hex").slice(0, 16);
  if (mergedHash !== refined.sourceHash) {
    throw new Error("The merge output changed after the last refine. Run pipeline:refine first.");
  }

  return {
    articles: Object.fromEntries(
      listArticleFiles().map((f) => [basename(f, ".json"), loadArticles<Article[]>(f) ?? []])
    ),
    lookups: loadData<GoogleLookupCache>("google-lookups.json") ?? {},
    knownMerges: loadData<KnownMerge[]>("known-merges.json") ?? [],
    merged,
    refined: refined.venues,
  };
}

async function main() {
  console.log("=== Publish ===\n");
  const force = process.argv.includes("--force");
  const data = loadPipelineData();

  await withDatabase(async (db) => {
    for (const name of await migrate(db)) console.log(`  Applied ${name}`);
    const counts = await publish(db, data, { force });
    for (const [name, n] of Object.entries(counts)) console.log(`  ${name}: ${n}`);
  });
  console.log("\n  Published. Article and venue counts in the database match the files.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
