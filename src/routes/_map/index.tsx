import { createFileRoute } from "@tanstack/react-router";
import { homeHead } from "../../lib/seo";

export const Route = createFileRoute("/_map/")({
  codeSplitGroupings: [], // Nothing to split, and a click would wait for the empty file
  head: ({ match }) => homeHead(match.context.i18n.t),
  component: () => null, // Layout handles everything
});
