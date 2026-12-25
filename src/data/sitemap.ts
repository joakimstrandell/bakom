/** The sitemap for search engines: the category pages and every listed venue. */
import type { VenueSummary } from "../types";
import { CATEGORY_ROUTES, DATA_MODES, VENUE_ROUTES, type DataMode } from "./categories";

const BASE_URL = "https://bakom.se";

export function toSitemap(venues: Record<DataMode, Pick<VenueSummary, "id">[]>): string {
  const paths = DATA_MODES.flatMap((mode) => [
    CATEGORY_ROUTES[mode],
    ...venues[mode].map((v) => VENUE_ROUTES[mode].replace("$id", encodeURIComponent(v.id))),
  ]);
  const urls = paths.map((path) => `  <url><loc>${BASE_URL}${path}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`;
}
