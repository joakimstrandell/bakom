import { createFileRoute } from "@tanstack/react-router";
import { listingHead } from "../../lib/seo";

export const Route = createFileRoute("/_map/f")({
  head: ({ match }) => listingHead("fika", match.context.i18n.t),
  component: () => null, // Layout handles everything
});
