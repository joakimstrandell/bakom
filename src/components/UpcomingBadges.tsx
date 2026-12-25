import { useTranslation } from "react-i18next";
import { Flame, Sparkles } from "lucide-react";
import type { VenueSummary } from "../types";
import { isNew } from "../lib/upcoming";
import { Badge } from "../ui";
import styles from "./UpcomingBadges.module.css";

/** Marks places that are new or on a list of the hottest ones. Nothing for the rest. */
export function UpcomingBadges({ venue }: { venue: VenueSummary }) {
  const { t } = useTranslation();
  const fresh = isNew(venue);
  if (!fresh && !venue.trending) return null;
  return (
    <span className={styles.badges}>
      {fresh && (
        <Badge variant="fresh">
          <Sparkles aria-hidden />
          {t("upcoming.new")}
        </Badge>
      )}
      {venue.trending && (
        <Badge variant="hot">
          <Flame aria-hidden />
          {t("upcoming.trending")}
        </Badge>
      )}
    </span>
  );
}
