import { useCallback, useEffect, useState } from "react";
import { DEFAULT_SIDE, SIDES, type Side } from "../lib/sides";

const STORAGE_KEY = "bakom-side";

/** The chosen side, remembered in this browser. */
export function useSide(): [Side, (side: Side) => void] {
  const [side, setSide] = useState<Side>(DEFAULT_SIDE);

  // Read after the first render, which has to match the HTML from the server
  useEffect(() => {
    try {
      const saved = SIDES.find((option) => option === localStorage.getItem(STORAGE_KEY));
      if (saved) setSide(saved);
    } catch {
      // Storage is blocked: keep the default
    }
  }, []);

  const choose = useCallback((next: Side) => {
    setSide(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage is blocked: the choice lasts until the page is closed
    }
  }, []);

  return [side, choose];
}
