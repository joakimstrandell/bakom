import type { VenueSummary } from "../types";
import { priceLabel } from "../lib/price";
import { Text } from "../ui";
import { ScoreBadge } from "./ScoreBadge";
import { UpcomingBadges } from "./UpcomingBadges";
import styles from "./VenueRow.module.css";

/** One place in the list and in the search results. */
export function VenueRow({ venue, distance }: { venue: VenueSummary; distance?: string }) {
  const facts = [distance, venue.cuisine, priceLabel(venue.priceRange)].filter(Boolean);
  return (
    <span className={styles.row}>
      <ScoreBadge score={venue.bakomScore} />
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
