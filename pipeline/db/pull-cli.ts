/** Pull CLI entry point. @see docs/pipeline.md */

import { ARTICLES_DIR, listArticleFiles, saveArticles, saveData } from "../utils/save.js";
import { migrate, withDatabase } from "./client.js";
import { pull } from "./pull.js";

async function main() {
  console.log("=== Pull ===\n");
  if (listArticleFiles().length > 0 && !process.argv.includes("--force")) {
    throw new Error(
      `${ARTICLES_DIR} already has data, which pulling would overwrite. Use --force to do that.`
    );
  }

  const data = await withDatabase(async (db) => {
    await migrate(db);
    return pull(db);
  });

  for (const [sourceId, articles] of Object.entries(data.articles)) {
    saveArticles(`${sourceId}.json`, articles);
  }
  saveData("google-lookups.json", data.lookups);
  saveData("known-merges.json", data.knownMerges);
  // No source hash: the refine step then starts from a fresh merge and carries these over.
  saveData("venues-refined.json", { sourceHash: "", venues: data.venues });
  console.log(`\n  Pulled ${data.venues.length} known venues`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
