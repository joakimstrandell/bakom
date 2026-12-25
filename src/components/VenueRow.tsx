import { useTranslation } from "react-i18next";
import { cuisineLabel } from "../lib/cuisines";
import { priceLabel } from "../lib/price";
import type { RankedVenue } from "../lib/sorting";
import { Text } from "../ui";
import { ScoreBadge } from "./ScoreBadge";
import { UpcomingBadges } from "./UpcomingBadges";
import styles from "./VenueRow.module.css";

/** One place in the list and in the search results. */
export function VenueRow({ venue, distance }: { venue: RankedVenue; distance?: string }) {
  const { t } = useTranslation();
  const facts = [distance, cuisineLabel(venue.cuisine, t), priceLabel(venue.priceRange)].filter(
    Boolean
  );
  return (
    <span className={styles.row}>
      <ScoreBadge score={venue.score} />
      <span className={styles.info}>
        <span className={styles.name}>
          <Text variant="label" truncate render={<span />}>
            {venue.name}
          </Text>
          <UpcomingBadges venue={venue} />
        </span>
        <Text variant="caption" muted truncate render={<span />}>
          {facts.join(" · ")}
        </Text>
        <Text variant="caption" muted truncate render={<span />}>
          {venue.address}
        </Text>
      </span>
    </span>
  );
}
