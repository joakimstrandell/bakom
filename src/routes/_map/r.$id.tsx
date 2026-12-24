import { createFileRoute } from "@tanstack/react-router";
import { venueHead } from "../../lib/seo";
import { loadVenueDetails } from "../../data/venues";

export const Route = createFileRoute("/_map/r/$id")({
  loader: ({ params }) => loadVenueDetails("restaurants", params.id),
  staleTime: Infinity,
  head: ({ loaderData }) =>
    venueHead(loaderData?.category === "restaurants" ? loaderData.venue : undefined, "restaurant"),
  component: () => null, // Layout handles everything
  errorComponent: () => null, // Layout shows the message in the detail panel
});
