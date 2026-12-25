import { useCallback, useEffect, useState } from "react";
import { DEFAULT_SORT, SCORES, type SortOption } from "../lib/sorting";

const STORAGE_KEY = "bakom-sort";

/** The chosen order. A choice of score is remembered in this browser. */
export function useSort(): [SortOption, (sort: SortOption) => void] {
  const [sort, setSort] = useState<SortOption>(DEFAULT_SORT);

  // Read after the first render, which has to match the HTML from the server
  useEffect(() => {
    try {
      const saved = SCORES.find((kind) => kind === localStorage.getItem(STORAGE_KEY));
      if (saved) setSort(saved);
    } catch {
      // Storage is blocked: keep the default
    }
  }, []);

  const choose = useCallback((next: SortOption) => {
    setSort(next);
    // Distance needs a position, which a new visit may not have
    if (next === "distance" || next === "name") return;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage is blocked: the choice lasts until the page is closed
    }
  }, []);

  return [sort, choose];
}
