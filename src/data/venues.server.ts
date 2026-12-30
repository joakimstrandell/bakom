/**
 * Where venue data comes from: the database. Server only.
 *
 * Without DATABASE_URL, for example on a new checkout, it is a few invented places.
 * The live app never shows those: it fails instead, and visitors get an error message.
 */
import * as database from "./database.server";
import * as sample from "./sample.server";

const useSample = !process.env.DATABASE_URL && process.env.VERCEL_ENV !== "production";

export const { findVenueSummaries, findVenueDetails, findVenueExtras } = useSample ? sample : database;
