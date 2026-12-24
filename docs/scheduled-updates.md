# Scheduled data updates

`.github/workflows/update-data.yml` collects venue data, runs the pipeline and saves the result. **The daily schedule is off.** Until it is switched on, the workflow only runs when someone starts it under Actions > Update data > Run workflow.

## What runs

| | Sources |
|---|---|
| Every run | White Guide (reviews and news), SvD, DI, Krogguiden, Thatsup |
| Never | Falstaff (needs a browser), DN (needs a login) and Michelin (its robots.txt prohibits automated collection). They keep their last good data |

Then merge, Google lookups for new venues only, score and optimize. The four frontend files are left as a download on the run for 14 days.

- **Saving run** (`save` on, and every scheduled run): starts from the database and saves back to it.
- **Trial run** (`save` off): starts from the files in the repository and stores nothing.

## When something fails

- One failing source does not stop the others. The rest are still saved.
- The run turns red, and its summary shows each source with its entry count before and after.
- An issue called "Data update is failing" is opened and assigned to the repository owner. Later failures add a comment, and the next good run closes it.

## Secrets

Add these under Settings > Secrets and variables > Actions, in the repository that holds this workflow:

| Name | Used for |
|---|---|
| `GOOGLE_PLACES_API_KEY` | Looking up new venues. Not needed when the Google limit is 0 |
| `DATABASE_URL` | Loading and saving data. Use Supabase's session pooler address (port 5432), because the direct address needs IPv6. Not needed for a trial run |
| `DATABASE_CA_CERT` | The text of Supabase's SSL certificate. Loading and saving refuse to connect without it. Not needed for a trial run |

## Switching on the daily run

1. Check that both of these have been merged:
   - Collection that is safe to run unattended: `pnpm pipeline:collect --source <id>` keeps the last good file and exits with an error when a source fails or shrinks suspiciously.
   - The database, with `pnpm pipeline:pull` and `pnpm pipeline:publish`.
2. Add the three secrets.
3. Start a trial run with the default settings and compare the entry counts in its summary.
4. Start a run with `save` on and check that it ends green. Saving stops by itself if venues or a source's articles drop by more than 20%.
5. Remove the `#` in front of the two `schedule` lines in the workflow and merge that to the default branch.

To pause it later, use Actions > Update data > Disable workflow.

## Cost

Google figures are list prices, checked December 2026: [pricing](https://developers.google.com/maps/billing-and-pricing/pricing), [which fields cost what](https://developers.google.com/maps/documentation/places/web-service/data-fields). The free allowances are shared with anything else on the same Google billing account.

**New venues (built).** Up to 15 per scheduled run. Each takes one or two Text Search Enterprise calls ($35 per 1,000, first 1,000 a month free), so at most 930 calls a month, which stays free.

**Existing venues (proposed, not built).** Nothing refreshes them today. Searching for all 3,598 again costs about $126, or about $164 with the usual retries. Asking by stored place ID is cheaper and needs no retries:

| Refresh | Pace | Full round | Cost per month |
|---|---|---|---|
| Closures and coordinates (Place Details Pro, 5,000 free) | 120 a day | 30 days | $0 |
| Ratings, hours, phone, website (Place Details Enterprise, $20 per 1,000, 1,000 free) | 32 a day | 113 days | $0 |
| The same, faster | 120 a day | 30 days | about $54 |

The recommendation is the first two rows together, for $0. Closed venues are caught within a month, and ratings and hours are at most about four months old. The third row replaces the second if that is too old.

The rotation picks the venues with the oldest `googleCheckedAt`, which comes with the database, so it waits for that. [Google's policy](https://developers.google.com/maps/documentation/places/web-service/policies) allows storing coordinates for 30 days and generally does not allow storing ratings and hours. Storing them anyway was a deliberate choice for this project.

**GitHub Actions.** A private repository on the Free plan includes [2,000 minutes a month](https://docs.github.com/en/billing/concepts/product-billing/github-actions), and more costs $0.006 per minute on Linux. A run is estimated at 45 minutes, about 1,400 a month. Krogguiden alone takes about 20, because it asks for 20 seconds between requests. The first trial run will show the real figure.
