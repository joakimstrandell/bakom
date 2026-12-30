import { createFileRoute } from "@tanstack/react-router";
import { venueHead } from "../../lib/seo";
import { loadVenueDetails } from "../../data/venues";

export const Route = createFileRoute("/_map/r/$id")({
  codeSplitGroupings: [], // Nothing to split, and a click would wait for the empty file
  loader: ({ params }) => loadVenueDetails("restaurants", params.id),
  staleTime: Infinity,
  head: ({ loaderData, match }) =>
    venueHead(
      loaderData?.category === "restaurants" ? loaderData.venue : undefined,
      "restaurant",
      match.context.i18n.t
    ),
  component: () => null, // Layout handles everything
  errorComponent: () => null, // Layout shows the message in the detail panel
});
