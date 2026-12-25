import { createFileRoute } from "@tanstack/react-router";
import { toSitemap } from "../data/sitemap";
import { findVenueSummaries } from "../data/venues.server";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const [restaurants, bars, fika, hotels] = await Promise.all([
          findVenueSummaries("restaurants"),
          findVenueSummaries("bars"),
          findVenueSummaries("fika"),
          findVenueSummaries("hotels"),
        ]);
        return new Response(toSitemap({ restaurants, bars, fika, hotels }), {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400",
          },
        });
      },
    },
  },
});
