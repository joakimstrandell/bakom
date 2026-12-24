---
name: run-pipeline
description: |
  Run the full Bakom data pipeline end-to-end: collect → Chrome-MCP enrichment → merge → refine (Google Places) → score → optimize.
  Handles Chrome-MCP interleaves and prompts for user confirmation before Google Places spend.
  Usage: /run-pipeline [--skip-chrome] [--skip-refine] [--force]
---

# Run Pipeline

Orchestrates the 5-phase data pipeline with checkpoints and safety gates. See [docs/pipeline.md](../../../docs/pipeline.md) for the full data model.

## Arguments

- `--skip-chrome`: Skip Chrome-MCP interleave steps (`/scrape-falstaff`, `/enrich-quotes --source dn`). Useful when Chrome is unavailable or those sources were scraped recently.
- `--skip-refine`: Skip `pnpm pipeline:refine`. Uses existing `venues-refined.json`. Saves ~$5 on re-runs where the venue set hasn't changed.
- `--force`: Pass `--force` to sub-steps that support it (Krogguiden `--force`, refine `--force`).

## Phase 1: Collect

### 1a. Automated collection

```bash
pnpm pipeline:collect
```

Runs all automated source collectors (White Guide, DN metadata, SvD, Michelin, DI API snapshot, Krogguiden, Falstaff from cache, Thatsup). Exit code 1 means that a source failed or was rejected and kept its old data. The run is still complete.

**Checkpoint:** Read `pipeline/.data/collect-report.json` and report every source that isn't `updated`, plus all warnings. Suspicious drops are rejected automatically. Ask the user before using `--accept-drop <source>`.

### 1b. Chrome-MCP enrichment (skip if `--skip-chrome`)

Requires Chrome with the Claude in Chrome extension + logged-in sessions for paywalled sources.

1. **`/scrape-falstaff`** — refresh `falstaff-raw.json` via same-origin `fetch()` from falstaff.com (Cloudflare). ~8 min for ~550 URLs. Then re-run `pnpm pipeline:collect --source falstaff` to import into `falstaff.json`.
2. **`/enrich-quotes --source dn`** — confirm user is logged in to dn.se. Adds scores and addresses to articles lacking `enrichedAt`. Stores no article text.

## Phase 2: Merge

```bash
pnpm pipeline:merge
```

**Checkpoint:** Report total venues, sourceCount distribution, top cities. Expected ~4000 venues for the current source set.

## Phase 3: Refine

Skip if `--skip-refine`.

**Always compute and display the cost estimate before running.** Load `venues-merged.json` and `google-lookups.json`; count venues without a `googlePlaceId` and not in cache. Multiply by 1.3 (retry factor). Report:

```
New venues needing Google API calls: <N>
Estimated calls (with 1.3× retry): <N*1.3>
Estimated cost (Enterprise + Atmosphere, $35/1k): $<cost>
```

Note: the script's built-in estimate quotes $0.032/call (Essentials pricing), but the current field mask includes atmosphere fields, so real billing is ~10% higher (~$0.035/call).

**Ask the user to confirm before running:**

```bash
pnpm pipeline:refine
```

## Phase 4: Score

```bash
pnpm pipeline:score
```

**Checkpoint:** Report score distribution histogram, top 5 venues, metro region averages.

## Phase 5: Optimize

```bash
pnpm pipeline:optimize
```

**Checkpoint:** Report final counts (restaurants, bars, fika, hotels), frontend file sizes, sitemap URL count.

## Final report

At the end, summarize:

| Phase | Result |
|---|---|
| Collect | status, entries and changes by source, from the report |
| Chrome MCP | rated venues / enriched count per source |
| Merge | total venues, sourceCount distribution |
| Refine (Google) | new API calls, actual cost, cleanup/dedup counts |
| Score | average, top 5, 90+ count |
| Optimize | restaurants / bars / fika / hotels, frontend file sizes |

Also mention the actual wall-clock time and any failure modes hit.

## Failure modes (when to stop and ask)

- **Chrome same-origin fetch returns paywall text** instead of real content: check login state in the tab; if logged out, prompt user to log in and retry.
- **Google Places 403/429**: stop, report error, don't loop. The script saves progress every 100 venues.
- **A source is `failed` or `rejected`**: its old data is still in place, so continue with the other phases and tell the user.
