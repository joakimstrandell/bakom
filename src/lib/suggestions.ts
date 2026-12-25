/** Suggestions for changed and new places. @see docs/suggestions.md */
import { createServerFn } from "@tanstack/react-start";

/** The database has the same limit. */
export const MAX_LENGTH = 1000;

function readText(value: unknown, max: number): string {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text || text.length > max) throw new Error("Invalid suggestion");
  return text;
}

export const suggestChangeFn = createServerFn({ method: "POST" })
  .validator((data: { venueId: string; message: string }) => ({
    venueId: readText(data.venueId, 200),
    message: readText(data.message, MAX_LENGTH),
  }))
  .handler(async ({ data }) => {
    const { saveChange } = await import("../data/suggestions.server");
    await saveChange(data.venueId, data.message);
  });

export const suggestVenueFn = createServerFn({ method: "POST" })
  .validator((data: { message: string }) => ({ message: readText(data.message, MAX_LENGTH) }))
  .handler(async ({ data }) => {
    const { saveVenue } = await import("../data/suggestions.server");
    await saveVenue(data.message);
  });
