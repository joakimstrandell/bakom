import { useCallback, useSyncExternalStore } from "react";

/** The server, and the first render in the browser, use `serverValue`. */
export function useMediaQuery(query: string, serverValue = false): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query]
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => serverValue
  );
}

/** The same 768px that the stylesheets switch layout at. */
export function useIsDesktop(): boolean {
  return useMediaQuery("(min-width: 768px)", true);
}
