/** Suggestions for changed and new places. @see docs/suggestions.md */
import { createServerFn } from "@tanstack/react-start";

/** The database has the same limits. */
export const MAX_LENGTH = { message: 1000, name: 120, city: 80 };

function readText(value: unknown, max: number, required = true): string {
  const text = typeof value === "string" ? value.trim() : "";
  if ((required && !text) || text.length > max) throw new Error("Invalid suggestion");
  return text;
}

export const suggestChangeFn = createServerFn({ method: "POST" })
  .validator((data: { venueId: string; message: string }) => ({
    venueId: readText(data.venueId, 200),
    message: readText(data.message, MAX_LENGTH.message),
  }))
  .handler(async ({ data }) => {
    const { saveChange } = await import("../data/suggestions.server");
    await saveChange(data.venueId, data.message);
  });

export const suggestVenueFn = createServerFn({ method: "POST" })
  .validator((data: { name: string; city: string; message: string }) => ({
    name: readText(data.name, MAX_LENGTH.name),
    city: readText(data.city, MAX_LENGTH.city),
    message: readText(data.message, MAX_LENGTH.message, false),
  }))
  .handler(async ({ data }) => {
    const { saveVenue } = await import("../data/suggestions.server");
    await saveVenue(data.name, data.city, data.message);
  });
