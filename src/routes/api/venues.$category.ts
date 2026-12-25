import { createFileRoute } from "@tanstack/react-router";
import { isDataMode } from "../../data/categories";
import { findVenueSummaries } from "../../data/venues.server";

/** The list behind the map: one category, without detail-only fields. */
export const Route = createFileRoute("/api/venues/$category")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!isDataMode(params.category)) return new Response("Not found", { status: 404 });
        return Response.json(await findVenueSummaries(params.category), {
          // The URL carries the build version, so a cached copy never outlives a deploy
          headers: { "Cache-Control": "public, max-age=86400, s-maxage=86400" },
        });
      },
    },
  },
});
