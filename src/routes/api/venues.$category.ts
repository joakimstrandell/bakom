import { createFileRoute } from "@tanstack/react-router";
import { isDataMode } from "../../data/categories";
import { VENUE_CACHE_CONTROL } from "../../data/cache";
import { findVenueSummaries } from "../../data/venues.server";

/** The list behind the map: one category, without detail-only fields. */
export const Route = createFileRoute("/api/venues/$category")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!isDataMode(params.category)) return new Response("Not found", { status: 404 });
        return Response.json(await findVenueSummaries(params.category), {
          headers: { "Cache-Control": VENUE_CACHE_CONTROL },
        });
      },
    },
  },
});
