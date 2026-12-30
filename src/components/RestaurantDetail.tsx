import { useTranslation } from "react-i18next";
import { Clock, ExternalLink, Globe, List, MapIcon, MapPin, Navigation, Phone } from "lucide-react";
import type { Restaurant, VenueSummary, MichelinDistinction, HoursEntry } from "../types";
import { cuisineLabel } from "../lib/cuisines";
import { priceLabel } from "../lib/price";
import {
  Button,
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
  PanelBody,
  PanelHeader,
  PanelTitle,
  Section,
  Text,
  usePanel,
} from "../ui";
import { OpenStatus } from "./OpenStatus";
import { ScoreBadge } from "./ScoreBadge";
import { UpcomingBadges } from "./UpcomingBadges";
import { StarDisplay, PipDisplay } from "./Ratings";
import { ReviewQuotes } from "./ReviewQuotes";
import { SuggestChange } from "./SuggestDialogs";
import styles from "./RestaurantDetail.module.css";

const MICHELIN_SYMBOLS: Partial<Record<MichelinDistinction, string>> = {
  "1_star": "★",
  "2_star": "★★",
  "3_star": "★★★",
  "1_key": "🔑",
  "2_key": "🔑🔑",
  "3_key": "🔑🔑🔑",
};

/**
 * Get hours for each day of the week, starting from today.
 * Returns array of { day: number, dayName: string, hours: string }
 */
function getHoursByDay(
  hours: HoursEntry[],
  dayNames: string[],
  closedLabel: string
): { day: number; dayName: string; hours: string }[] {
  if (!hours || hours.length === 0) return [];

  const today = new Date().getDay();
  const result: { day: number; dayName: string; hours: string }[] = [];

  // Build lookup of day -> times
  const dayTimeLookup: Record<number, string[]> = {};
  for (const entry of hours) {
    const timeStr = `${entry.open}–${entry.close}`;
    for (const day of entry.days) {
      if (!dayTimeLookup[day]) dayTimeLookup[day] = [];
      dayTimeLookup[day].push(timeStr);
    }
  }

  // Start from today, go through 7 days
  for (let i = 0; i < 7; i++) {
    const day = (today + i) % 7;
    const times = dayTimeLookup[day];
    result.push({
      day,
      dayName: dayNames[day],
      hours: times ? times.join(", ") : closedLabel,
    });
  }

  return result;
}

type Venue = VenueSummary & Partial<Restaurant>;

// ─── Scores ─────────────────────────────────────────────────────

/** Ranks by the combined score, then the two scores behind it. */
function ScoreSummary({ venue }: { venue: Venue }) {
  const { t } = useTranslation();
  const { total, metroRegion: region } = venue;
  const ranks = [
    total?.rankRegion != null &&
      region &&
      region !== "sweden" &&
      t("detail.rank_region", { rank: total.rankRegion, region: t(`regions.${region}`) }),
    total?.rank != null && t("detail.rank_sweden", { rank: total.rank }),
  ].filter(Boolean);

  return (
    <div className={styles.summary}>
      <dl className={styles.scores}>
        {(["critics", "people"] as const).map((kind) => (
          <div key={kind}>
            <dt>{t(`sort.${kind}`)}</dt>
            <dd>
              <ScoreBadge score={venue[kind]?.score} size="sm" />
            </dd>
          </div>
        ))}
      </dl>
      {ranks.length > 0 && (
        <Text variant="caption" muted>
          {ranks.join(" · ")}
        </Text>
      )}
    </div>
  );
}

// ─── Ratings ────────────────────────────────────────────────────

function Stars({ rating, count }: { rating: number; count?: number }) {
  return (
    <>
      <StarDisplay rating={rating} />
      {rating.toFixed(1)}
      {count != null && count > 0 && <span className={styles.count}>({count})</span>}
    </>
  );
}

/** One line per source that rated the place or that links to a review of it. */
function SourceRatings({ venue }: { venue: Venue }) {
  const { t } = useTranslation();
  const { ratings } = venue;
  const links = venue.links ?? {};
  const rated = (value: number | null | undefined): value is number => value != null && value > 0;

  const rows = [
    {
      name: "Michelin",
      href: links.michelin,
      rating: ratings.michelin && (
        <span className={styles.michelin} role="img" aria-label={t(`michelin.${ratings.michelin}`)}>
          {MICHELIN_SYMBOLS[ratings.michelin] ?? t(`michelin.${ratings.michelin}`)}
        </span>
      ),
    },
    {
      name: "White Guide",
      href: links.whiteguide,
      rating: ratings.whiteguide && t(`whiteguide.${ratings.whiteguide}`),
    },
    {
      name: "SvD",
      href: links.svd,
      rating: rated(ratings.svd) && (
        <>
          <PipDisplay score={ratings.svd} />
          {ratings.svd}/6
        </>
      ),
    },
    {
      name: "DN",
      href: links.dn,
      rating: rated(ratings.dn) && (
        <>
          <PipDisplay score={ratings.dn} max={5} />
          {ratings.dn}/5
        </>
      ),
    },
    { name: "DI Weekend", href: links.di, rating: rated(ratings.di) && `${ratings.di}/25` },
    {
      name: "Krogguiden",
      href: links.krogguiden,
      rating: rated(ratings.krogguiden) && <Stars rating={ratings.krogguiden} />,
    },
    {
      name: "Falstaff",
      href: links.falstaff,
      rating: rated(ratings.falstaff) && `${ratings.falstaff}/100`,
    },
    {
      name: "Thatsup",
      href: links.thatsup,
      rating: rated(ratings.thatsup) && (
        <Stars rating={ratings.thatsup} count={venue.thatsupReviewCount} />
      ),
    },
    {
      name: "Google",
      href: links.google,
      rating: rated(ratings.google) && (
        <Stars rating={ratings.google} count={venue.googleRatingCount} />
      ),
    },
  ].filter((row) => row.rating || row.href);

  if (rows.length === 0) return null;
  return (
    <Section title={t("detail.ratings")}>
      <dl className={styles.ratings}>
        {rows.map(({ name, href, rating }) => (
          <div key={name} className={styles.rating}>
            <dt>
              {href ? (
                <a href={href} target="_blank" rel="noopener noreferrer">
                  {name}
                  <ExternalLink aria-hidden />
                </a>
              ) : (
                name
              )}
            </dt>
            <dd>{rating || <span className={styles.count}>{t("detail.visited")}</span>}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

// ─── Opening hours ──────────────────────────────────────────────

function OpeningHours({ hours }: { hours: HoursEntry[] }) {
  const { t } = useTranslation();
  const dayNames = t("days", { returnObjects: true }) as string[];

  return (
    <Collapsible>
      <CollapsibleTrigger className={styles.contact}>
        <Clock aria-hidden />
        <OpenStatus hours={hours} />
      </CollapsibleTrigger>
      <CollapsiblePanel>
        <dl className={styles.hours} aria-label={t("detail.hours")}>
          {getHoursByDay(hours, dayNames, t("detail.closed")).map((entry) => (
            <div key={entry.day}>
              <dt>{entry.dayName}</dt>
              <dd>{entry.hours}</dd>
            </div>
          ))}
        </dl>
      </CollapsiblePanel>
    </Collapsible>
  );
}

// ─── Show on map or in list ─────────────────────────────────────

/** The view that is hidden now, and how to show the place there */
type OtherView = { view: "map" | "list"; onShow: () => void };

function ShowInOtherView({ view, onShow }: OtherView) {
  const { t } = useTranslation();
  const { collapse } = usePanel();
  return (
    <Button
      variant="outline"
      onClick={() => {
        // At full height the panel would cover the place
        collapse();
        onShow();
      }}
    >
      {view === "map" ? <MapIcon aria-hidden /> : <List aria-hidden />}
      {t(view === "map" ? "detail.show_on_map" : "detail.show_in_list")}
    </Button>
  );
}

// ─── Main Component ─────────────────────────────────────────────

type RestaurantDetailProps = {
  /** The list entry at first, then the complete venue once its details have loaded */
  restaurant: Venue;
  /** The details could not be loaded; the list entry is still shown */
  detailsFailed?: boolean;
  /** Pass it where the map and the list take turns, to offer a button that switches */
  otherView?: OtherView;
};

export default function RestaurantDetail({
  restaurant: r,
  detailsFailed = false,
  otherView,
}: RestaurantDetailProps) {
  const { t } = useTranslation();
  const facts = [cuisineLabel(r.cuisine, t), priceLabel(r.priceRange)].filter(Boolean).join(" · ");
  const place = encodeURIComponent([r.name, r.address, r.city].filter(Boolean).join(" "));

  return (
    <>
      <PanelHeader closeLabel={t("detail.close")}>
        <div className={styles.intro}>
          <ScoreBadge score={r.total?.score} size="lg" />
          <div className={styles.names}>
            <PanelTitle>{r.name}</PanelTitle>
            {facts && <Text muted>{facts}</Text>}
            <UpcomingBadges venue={r} />
          </div>
        </div>
        <ScoreSummary venue={r} />
      </PanelHeader>

      <PanelBody>
        <Section>
          <div className={styles.actions}>
            <Button
              render={
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${place}`}
                  target="_blank"
                  rel="noopener noreferrer"
                />
              }
            >
              <Navigation aria-hidden />
              {t("detail.directions")}
            </Button>
            {r.website && (
              <Button
                variant="outline"
                render={<a href={r.website} target="_blank" rel="noopener noreferrer" />}
              >
                <Globe aria-hidden />
                {t("detail.website")}
              </Button>
            )}
            {/* Last, so that nothing takes its place under the finger if it goes away */}
            {otherView && <ShowInOtherView {...otherView} />}
          </div>
          {detailsFailed && (
            <Text role="alert" muted>
              {t("detail.load_error")}
            </Text>
          )}
        </Section>

        <Section className={styles.contacts}>
          {r.hours && r.hours.length > 0 && <OpeningHours hours={r.hours} />}
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${place}`}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.contact}
          >
            <MapPin aria-hidden />
            <span>
              {r.address}
              {r.postalCode && `, ${r.postalCode}`}
              {r.city && !r.address.includes(r.city) && ` ${r.city}`}
            </span>
          </a>
          {r.phone && (
            <a href={`tel:${r.phone}`} className={styles.contact}>
              <Phone aria-hidden />
              <span>{r.phone}</span>
            </a>
          )}
        </Section>

        <SourceRatings venue={r} />
        {r.quotes && r.quotes.length > 0 && <ReviewQuotes quotes={r.quotes} />}
        <Section>
          <SuggestChange venue={r} />
        </Section>
      </PanelBody>
    </>
  );
}
