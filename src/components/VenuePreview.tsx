import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { cuisineLabel } from "../lib/cuisines";
import { priceLabel } from "../lib/price";
import type { RankedVenue } from "../lib/sorting";
import { HoverCard, HoverCardContent, Text } from "../ui";
import { OpenStatus } from "./OpenStatus";
import { ScoreBadge } from "./ScoreBadge";
import { UpcomingBadges } from "./UpcomingBadges";
import styles from "./VenuePreview.module.css";

/** The card shown while the pointer is on a place on the map. One card for all places. */
export function VenuePreview({
  controller,
}: {
  controller: ComponentProps<typeof HoverCard>["controller"];
}) {
  return (
    <HoverCard controller={controller}>
      <HoverCardContent<RankedVenue> className={styles.card}>
        {({ payload }) => payload && <Preview venue={payload} />}
      </HoverCardContent>
    </HoverCard>
  );
}

function Preview({ venue }: { venue: RankedVenue }) {
  const { t } = useTranslation();
  const facts = [cuisineLabel(venue.cuisine, t), priceLabel(venue.priceRange)].filter(Boolean);
  return (
    <div className={styles.preview}>
      <ScoreBadge score={venue.score} size="lg" />
      <div className={styles.info}>
        <Text variant="label">{venue.name}</Text>
        {facts.length > 0 && (
          <Text variant="caption" muted>
            {facts.join(" · ")}
          </Text>
        )}
        {venue.hours && venue.hours.length > 0 && (
          <Text variant="caption">
            <OpenStatus hours={venue.hours} />
          </Text>
        )}
        <UpcomingBadges venue={venue} />
      </div>
    </div>
  );
}
