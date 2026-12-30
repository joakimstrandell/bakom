import {
  useCallback,
  useState,
  useMemo,
  useRef,
  useEffect,
  useImperativeHandle,
  type CSSProperties,
  type Ref,
} from "react";
import { useTranslation } from "react-i18next";
import { Link } from "@tanstack/react-router";
import { useVirtualizer } from "@tanstack/react-virtual";
import { VENUE_ROUTES, type DataMode } from "../data/categories";
import { calculateDistance, formatDistance } from "../lib/distance";
import { PRELOAD_DELAY } from "../lib/preload";
import { shownScore, type RankedVenue, type SortOption } from "../lib/sorting";
import { Button, Text, VisuallyHidden } from "../ui";
import { VenueRow } from "./VenueRow";
import styles from "./RestaurantList.module.css";

export type RestaurantListHandle = {
  /** Whether the list is scrolled to where the place shows, at least in part */
  isInView: (id: string) => boolean;
  /** Scrolls to the place */
  reveal: (id: string) => void;
};

type RestaurantListProps = {
  ref?: Ref<RestaurantListHandle>;
  /** Best first */
  restaurants: RankedVenue[];
  selectedId: string | undefined;
  userLocation: { lat: number; lng: number } | null;
  onClearFilters: () => void;
  dataMode: DataMode;
  sort: SortOption;
};

const ROW_HEIGHT = 80;

export default function RestaurantList({
  ref,
  restaurants,
  selectedId,
  userLocation,
  onClearFilters,
  dataMode,
  sort,
}: RestaurantListProps) {
  const { t, i18n } = useTranslation();
  const scroller = useRef<HTMLDivElement>(null);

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
    if (sort === shownScore(sort)) return restaurants;
    const sorted = [...restaurants];
    if (sort === "name") {
      sorted.sort((a, b) => a.name.localeCompare(b.name, i18n.language));
    } else {
      sorted.sort(
        (a, b) => (distances.get(a.id) ?? Infinity) - (distances.get(b.id) ?? Infinity) || 0
      );
    }
    return sorted;
  }, [restaurants, sort, distances, i18n.language]);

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
    // `reveal` leaves the place before it in view
    scrollPaddingStart: ROW_HEIGHT,
  });

  useImperativeHandle(
    ref,
    () => ({
      isInView: (id) => {
        const row = virtualizer.getVirtualItems().find((item) => item.key === id);
        if (!row || !scroller.current) return false;
        const { scrollTop, clientHeight } = scroller.current;
        return row.end > scrollTop && row.start < scrollTop + clientHeight;
      },
      reveal: (id) => {
        const index = sortedRestaurants.findIndex((venue) => venue.id === id);
        if (index >= 0) virtualizer.scrollToIndex(index, { align: "start" });
      },
    }),
    [sortedRestaurants, virtualizer]
  );

  const renderRow = (
    venue: RankedVenue,
    props?: { ref: Ref<HTMLLIElement>; style: CSSProperties; "data-index": number }
  ) => {
    const distance = sort === "distance" ? distances.get(venue.id) : undefined;
    return (
      <li key={venue.id} className={styles.item} {...props}>
        <Link
          to={VENUE_ROUTES[dataMode]}
          params={{ id: venue.id }}
          preload="intent"
          preloadDelay={PRELOAD_DELAY}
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
      <VisuallyHidden>
        <div role="status">
          <h2>{t(`list.${dataMode}`, { count: restaurants.length })}</h2>
        </div>
      </VisuallyHidden>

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
