export type Language = "sv" | "en";

export function isLanguage(value: unknown): value is Language {
  return value === "sv" || value === "en";
}

/**
 * Pick from an Accept-Language header, such as "de,sv;q=0.8,en;q=0.5".
 * Visitors with neither language get English. Without a header, as from most search
 * engines, the page is Swedish.
 */
export function preferredLanguage(header: string | undefined): Language {
  if (!header?.trim()) return "sv";
  const wanted = header
    .split(",")
    .map((entry) => {
      const [tag, ...params] = entry.trim().toLowerCase().split(";");
      const quality = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      return { language: tag.split("-")[0], quality: quality ? Number(quality.slice(2)) : 1 };
    })
    .filter(({ quality }) => quality > 0)
    .sort((a, b) => b.quality - a.quality)
    .map(({ language }) => language);
  return wanted.find(isLanguage) ?? "en";
}
