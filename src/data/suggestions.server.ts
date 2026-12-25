/** Saves suggestions to the database. Server only. @see docs/suggestions.md */
import { getPool } from "./database.server";

export async function saveChange(venueId: string, message: string): Promise<void> {
  await getPool().query("select feedback.suggest_change($1, $2)", [venueId, message]);
}

export async function saveVenue(message: string): Promise<void> {
  await getPool().query("select feedback.suggest_venue($1)", [message]);
}
