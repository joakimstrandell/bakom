import { createFileRoute } from "@tanstack/react-router";
import { homeHead } from "../../lib/seo";

export const Route = createFileRoute("/_map/")({
  head: ({ match }) => homeHead(match.context.i18n.t),
  component: () => null, // Layout handles everything
});
