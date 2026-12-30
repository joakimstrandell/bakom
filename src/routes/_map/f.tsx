import { createFileRoute } from "@tanstack/react-router";
import { listingHead } from "../../lib/seo";

export const Route = createFileRoute("/_map/f")({
  codeSplitGroupings: [], // Nothing to split, and a click would wait for the empty file
  head: ({ match }) => listingHead("fika", match.context.i18n.t),
  component: () => null, // Layout handles everything
});
