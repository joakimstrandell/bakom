import { createContext, use } from "react";

type PanelContextValue = {
  close: () => void;
  /** Back to half the screen, for a `peek` panel on a phone. Otherwise does nothing. */
  collapse: () => void;
};

export const PanelContext = createContext<PanelContextValue | null>(null);

/** Closes or resizes the panel from a component inside it. */
export function usePanel(): PanelContextValue {
  const panel = use(PanelContext);
  if (!panel) throw new Error("Panel parts must be inside a Panel");
  return panel;
}
