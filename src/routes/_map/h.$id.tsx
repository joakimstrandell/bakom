import { createFileRoute } from "@tanstack/react-router";
import { venueHead } from "../../lib/seo";
import { loadVenueDetails } from "../../data/venues";

export const Route = createFileRoute("/_map/h/$id")({
  loader: ({ params }) => loadVenueDetails("hotels", params.id),
  staleTime: Infinity,
  head: ({ loaderData }) =>
    venueHead(loaderData?.category === "hotels" ? loaderData.venue : undefined, "hotel"),
  component: () => null, // Layout handles everything
  errorComponent: () => null, // Layout shows the message in the detail panel
});
