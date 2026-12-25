import { useTranslation } from "react-i18next";
import { Flame, Sparkles } from "lucide-react";
import type { VenueSummary } from "../types";
import { isNew } from "../lib/upcoming";

/** Marks places that are new or on a list of the hottest ones. Empty for the rest. */
export function UpcomingBadges({ venue }: { venue: VenueSummary }) {
  const { t } = useTranslation();
  const badge =
    "inline-flex items-center gap-1 h-5 px-1.5 rounded text-[11px] font-semibold whitespace-nowrap";
  return (
    <>
      {isNew(venue) && (
        <span
          className={`${badge} bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300`}
        >
          <Sparkles className="size-3" aria-hidden />
          {t("upcoming.new")}
        </span>
      )}
      {venue.trending && (
        <span
          className={`${badge} bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300`}
        >
          <Flame className="size-3" aria-hidden />
          {t("upcoming.trending")}
        </span>
      )}
    </>
  );
}
