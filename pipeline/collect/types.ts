import type { Article } from "../types.js";

export type CollectContext = {
  /** The last good data for this source. Empty on the first run. */
  previous: Article[];
  force: boolean;
};

export type CollectResult = {
  /** The complete new data set for the source, not only what is new */
  articles: Article[];
  /** Problems that didn't stop the collector but that someone should see */
  warnings?: string[];
  /** Set when the source wasn't contacted, with the reason */
  notRefreshed?: string;
};

/**
 * Collectors return data and never save it: `run.ts` compares the result with
 * the last good data and decides whether to keep it. Throw when the source as
 * a whole can't be read.
 */
export type Collector = (context: CollectContext) => Promise<CollectResult>;
