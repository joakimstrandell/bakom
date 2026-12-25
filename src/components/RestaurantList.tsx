import {
  useCallback,
  useState,
  useMemo,
  useRef,
  useEffect,
  type CSSProperties,
  type Ref,
} from "react";
import { useTranslation } from "react-i18next";
import { Link } from "@tanstack/react-router";
import { useVirtualizer } from "@tanstack/react-virtual";
import { VENUE_ROUTES, type DataMode } from "../data/categories";
import { calculateDistance, formatDistance } from "../lib/distance";
import type { RankedVenue, Side } from "../lib/sides";
import { Button, Segment, SegmentedControl, Text } from "../ui";
import { SideSwitch } from "./SideSwitch";
import { VenueRow } from "./VenueRow";
import styles from "./RestaurantList.module.css";

type SortOption = "name" | "score" | "distance";

type RestaurantListProps = {
  /** Best first */
  restaurants: RankedVenue[];
  selectedId: string | undefined;
  userLocation: { lat: number; lng: number } | null;
  locationDenied: boolean;
  onRequestLocation: () => Promise<boolean>;
  onClearFilters: () => void;
  dataMode: DataMode;
  side: Side;
  onSideChange: (side: Side) => void;
};

const ROW_HEIGHT = 80;

export default function RestaurantList({
  restaurants,
  selectedId,
  userLocation,
  locationDenied,
  onRequestLocation,
  onClearFilters,
  dataMode,
  side,
  onSideChange,
}: RestaurantListProps) {
  const { t } = useTranslation();
  const [sortBy, setSortBy] = useState<SortOption>("score");
  const scroller = useRef<HTMLDivElement>(null);

  const handleSort = async (next: string | null) => {
    // Distance needs a position. Stay on the current order until there is one.
    if (next === "distance" && !userLocation && !(await onRequestLocation())) return;
    if (next) setSortBy(next as SortOption);
  };

  // Calculate distances for all restaurants (memoized)
  const distances = useMemo(() => {
    if (!userLocation) return new Map<string, number>();
    const map = new Map<string, number>();
    for (const r of restaurants) {
      if (r.lat != null && r.lng != null) {
        map.set(r.id, calculateDistance(userLocation.lat, userLocation.lng, r.lat, r.lng));
      }
    }
    return map;
  }, [restaurants, userLocation]);

  const sortedRestaurants = useMemo(() => {
    // Already sorted by score
    if (sortBy === "score") return restaurants;
    const sorted = [...restaurants];
    if (sortBy === "name") {
      sorted.sort((a, b) => a.name.localeCompare(b.name, "sv"));
    } else {
      sorted.sort(
        (a, b) => (distances.get(a.id) ?? Infinity) - (distances.get(b.id) ?? Infinity) || 0
      );
    }
    return sorted;
  }, [restaurants, sortBy, distances]);

  // Track hydration — render static list during SSR for search engines
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Measured heights follow the place, not its position, so rows don't overlap after filtering
  const getItemKey = useCallback(
    (index: number) => sortedRestaurants[index].id,
    [sortedRestaurants]
  );

  const virtualizer = useVirtualizer({
    count: sortedRestaurants.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => ROW_HEIGHT,
    getItemKey,
    overscan: 5,
    enabled: mounted,
  });

  const renderRow = (
    venue: RankedVenue,
    props?: { ref: Ref<HTMLLIElement>; style: CSSProperties; "data-index": number }
  ) => {
    const distance = sortBy === "distance" ? distances.get(venue.id) : undefined;
    return (
      <li key={venue.id} className={styles.item} {...props}>
        <Link
          to={VENUE_ROUTES[dataMode]}
          params={{ id: venue.id }}
          className={styles.link}
          aria-current={venue.id === selectedId ? "page" : undefined}
        >
          <VenueRow
            venue={venue}
            distance={distance == null ? undefined : formatDistance(distance)}
          />
        </Link>
      </li>
    );
  };

  return (
    <div className={styles.root}>
      <div className={styles.header}>
        <SideSwitch value={side} onChange={onSideChange} />
        <div role="status">
          <Text variant="label" render={<h2 />}>
            {t(`list.${dataMode}`, { count: restaurants.length })}
          </Text>
        </div>
        <SegmentedControl aria-label={t("list.sort")} value={sortBy} onValueChange={handleSort}>
          <Segment value="score">{t("list.by_score")}</Segment>
          <Segment value="distance" disabled={locationDenied}>
            {t("list.by_distance")}
          </Segment>
          <Segment value="name">{t("list.by_name")}</Segment>
        </SegmentedControl>
      </div>

      {/* List — static during SSR for SEO, virtualized on client */}
      <div ref={scroller} className={styles.scroller}>
        {sortedRestaurants.length === 0 ? (
          <div className={styles.empty}>
            <Text muted>{t("list.empty")}</Text>
            <Button variant="outline" onClick={onClearFilters}>
              {t("filters.clear")}
            </Button>
          </div>
        ) : !mounted ? (
          <ul>{sortedRestaurants.slice(0, 50).map((venue) => renderRow(venue))}</ul>
        ) : (
          <ul className={styles.virtual} style={{ height: virtualizer.getTotalSize() }}>
            {virtualizer.getVirtualItems().map((row) =>
              renderRow(sortedRestaurants[row.index], {
                ref: virtualizer.measureElement,
                "data-index": row.index,
                style: { transform: `translateY(${row.start}px)` },
              })
            )}
          </ul>
        )}
      </div>
    </div>
  );
}
