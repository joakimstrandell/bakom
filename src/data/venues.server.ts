/**
 * Where venue data comes from. Server only.
 *
 * With DATABASE_URL set, it is the database. Without it, for example on a new
 * checkout, it is the JSON files. The files also step in when the database
 * can't be reached: Supabase pauses free projects that are rarely used.
 */
import * as database from "./database.server";
import * as files from "./files.server";

function withFallback<Args extends unknown[], Result>(
  fromDatabase: (...args: Args) => Promise<Result>,
  fromFiles: (...args: Args) => Promise<Result>
) {
  return async (...args: Args): Promise<Result> => {
    if (!process.env.DATABASE_URL) return fromFiles(...args);
    try {
      return await fromDatabase(...args);
    } catch (error) {
      console.error("Database failed, using the JSON files:", error);
      return fromFiles(...args);
    }
  };
}

export const findVenueSummaries = withFallback(
  database.findVenueSummaries,
  files.findVenueSummaries
);

export const findVenueDetails = withFallback(database.findVenueDetails, files.findVenueDetails);
