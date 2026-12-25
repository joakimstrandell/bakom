import "./lib/suggestionKey";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { parseMapPath } from "./data/categories";
import { loadVenueList } from "./data/venues";

export function getRouter() {
  return createRouter({
    routeTree,
    scrollRestoration: true,
    // The server rendered the page with a list that is not in the HTML, so the browser
    // needs its own copy before React takes over. The layout reports a failed load.
    hydrate: async () => {
      await loadVenueList(parseMapPath(window.location.pathname).mode).catch(() => {});
    },
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
