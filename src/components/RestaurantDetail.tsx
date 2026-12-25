import { useTranslation } from "react-i18next";
import { Clock, ExternalLink, Globe, MapPin, Navigation, Phone } from "lucide-react";
import type { Restaurant, VenueSummary, MichelinDistinction, HoursEntry } from "../types";
import { isOpen, getNextOpenTime } from "../lib/isOpen";
import { priceLabel } from "../lib/price";
import { SIDES } from "../lib/sides";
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
} from "../ui";
import { ScoreBadge } from "./ScoreBadge";
import { UpcomingBadges } from "./UpcomingBadges";
import { StarDisplay, PipDisplay } from "./Ratings";
import { ReviewQuotes } from "./ReviewQuotes";
import { SuggestChange } from "./SuggestDialogs";
import styles from "./RestaurantDetail.module.css";

const MICHELIN_LABELS: Record<MichelinDistinction, string> = {
  selected: "Selected",
  bib_gourmand: "Bib Gourmand",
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

/** Both scores side by side, with the rank from each. */
function Scores({ venue }: { venue: Venue }) {
  const { t } = useTranslation();
  const region = venue.metroRegion;
  return (
    <dl className={styles.scores}>
      {SIDES.map((side) => {
        const result = venue[side];
        const ranks = result && [
          region && region !== "sweden" && result.rankRegion != null
            ? t("detail.rank_region", { rank: result.rankRegion, region: t(`regions.${region}`) })
            : null,
          result.rank != null ? t("detail.rank_sweden", { rank: result.rank }) : null,
        ];
        return (
          <div key={side} className={styles.score}>
            <dt>
              <Text variant="label" render={<span />}>
                {t(`sides.${side}`)}
              </Text>
            </dt>
            <dd>
              <ScoreBadge score={result?.score} size="lg" />
              <Text variant="caption" muted render={<span />} className={styles.ranks}>
                {ranks
                  ? ranks.filter(Boolean).map((rank) => <span key={rank}>{rank}</span>)
                  : t(`sides.${side}_missing`)}
              </Text>
            </dd>
          </div>
        );
      })}
    </dl>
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
          {MICHELIN_LABELS[ratings.michelin]}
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
  const open = isOpen(hours);
  const next = open ? null : getNextOpenTime(hours);

  return (
    <Collapsible>
      <CollapsibleTrigger className={styles.contact}>
        <Clock aria-hidden />
        <span>
          {open !== null && (
            <strong className={open ? styles.open : styles.closed}>
              {open ? t("detail.open") : t("detail.closed_now")}
            </strong>
          )}
          {next && (
            <span className={styles.count}>
              {" · "}
              {next.day === new Date().getDay()
                ? t("detail.opens_at", { time: next.time })
                : t("detail.opens_day", { day: dayNames[next.day], time: next.time })}
            </span>
          )}
        </span>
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

// ─── Main Component ─────────────────────────────────────────────

type RestaurantDetailProps = {
  /** The list entry at first, then the complete venue once its details have loaded */
  restaurant: Venue;
  /** The details could not be loaded; the list entry is still shown */
  detailsFailed?: boolean;
};

export default function RestaurantDetail({
  restaurant: r,
  detailsFailed = false,
}: RestaurantDetailProps) {
  const { t } = useTranslation();
  const facts = [r.cuisine, priceLabel(r.priceRange)].filter(Boolean).join(" · ");
  const place = encodeURIComponent([r.name, r.address, r.city].filter(Boolean).join(" "));

  return (
    <>
      <PanelHeader closeLabel={t("detail.close")}>
        <PanelTitle>{r.name}</PanelTitle>
        {facts && <Text muted>{facts}</Text>}
        <UpcomingBadges venue={r} />
      </PanelHeader>

      <PanelBody>
        <Section>
          <Scores venue={r} />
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
