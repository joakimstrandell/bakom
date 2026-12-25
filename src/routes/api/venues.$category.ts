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
          // After an hour, the next visitor still gets the cached copy at once while Vercel
          // fetches a new one. The URL carries the build version, so no copy outlives a deploy.
          headers: {
            "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
          },
        });
      },
    },
  },
});
