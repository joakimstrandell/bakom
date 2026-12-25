import { I18nextProvider } from "react-i18next";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { parseMapPath } from "./data/categories";
import { loadVenueList } from "./data/venues";
import { createI18n } from "./i18n";
import { detectLanguage } from "./i18n/language";

export function getRouter() {
  const i18n = createI18n(detectLanguage());
  return createRouter({
    routeTree,
    context: { i18n },
    Wrap: ({ children }) => <I18nextProvider i18n={i18n}>{children}</I18nextProvider>,
    // The list stays in place between pages, and restoring would also scroll the place drawer
    scrollRestoration: false,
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
