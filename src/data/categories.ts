/** Venue categories and the URL paths that select them. */

export const DATA_MODES = ["restaurants", "bars", "fika", "hotels"] as const;

export type DataMode = (typeof DATA_MODES)[number];

export function isDataMode(value: string): value is DataMode {
  return (DATA_MODES as readonly string[]).includes(value);
}

/**
 * Read the category and the open venue from a map URL.
 * "/" and "/r/:id" are restaurants; "/b", "/f" and "/h" are the other categories.
 */
export function parseMapPath(pathname: string): { mode: DataMode; venueId?: string } {
  const [prefix, id] = pathname.split("/").filter(Boolean);
  const mode: DataMode =
    prefix === "h" ? "hotels" : prefix === "b" ? "bars" : prefix === "f" ? "fika" : "restaurants";
  return { mode, venueId: id ? safeDecode(id) : undefined };
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
