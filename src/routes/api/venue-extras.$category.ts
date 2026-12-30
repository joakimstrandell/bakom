import { createFileRoute } from "@tanstack/react-router";
import { isDataMode } from "../../data/categories";
import { VENUE_CACHE_CONTROL } from "../../data/cache";
import { findVenueExtras } from "../../data/venues.server";

/** What the list leaves out, for a whole category, so that places open without waiting. */
export const Route = createFileRoute("/api/venue-extras/$category")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!isDataMode(params.category)) return new Response("Not found", { status: 404 });
        return Response.json(await findVenueExtras(params.category), {
          headers: { "Cache-Control": VENUE_CACHE_CONTROL },
        });
      },
    },
  },
});
