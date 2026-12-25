/**
 * Shared layout for map-based routes.
 * The Map component lives here and is shared between / and /r/:id routes.
 */
import {
  ClientOnly,
  createFileRoute,
  Outlet,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import { lazy, Suspense, useState, useCallback, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { List, MapIcon, SlidersHorizontal } from "lucide-react";
import { CategoryNav } from "../components/CategoryNav";
import { FeedbackDialog } from "../components/FeedbackDialog";
import Filters from "../components/Filters";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { LocateButton } from "../components/LocateButton";
import { RegionSelect } from "../components/RegionSelect";
import RestaurantDetail from "../components/RestaurantDetail";
import RestaurantList from "../components/RestaurantList";
import { SortSelect } from "../components/SortSelect";
import { VenueSearch } from "../components/VenueSearch";
import { CATEGORY_ROUTES, VENUE_ROUTES, parseMapPath } from "../data/categories";
import {
  getVenueList,
  hasVenueList,
  loadVenueList,
  venueListUrl,
  type VenueDetails,
} from "../data/venues";
import type { VenueSummary } from "../types";
import { useFilters } from "../hooks/useFilters";
import { useLocation } from "../hooks/useLocation";
import { useSort } from "../hooks/useSort";
import { listedByScore, rankByScore, shownScore, type SortOption } from "../lib/sorting";
import { type RegionFilter, DEFAULT_REGION } from "../lib/regions";
import { Badge, Button, IconButton, Panel, Text, VisuallyHidden, useIsDesktop } from "../ui";
import styles from "./_map.module.css";

// Leaflet needs `window`, so this only renders in the browser (see ClientOnly below)
const Map = lazy(() => import("../components/Map"));

// The category this page load started on (browser only). Later categories are fetched by
// `beforeLoad`, so preloading them too would be wasted.
const LANDING_MODE =
  typeof window === "undefined" ? undefined : parseMapPath(window.location.pathname).mode;

export const Route = createFileRoute("/_map")({
  // Runs before every navigation; does nothing once the category's list is loaded
  beforeLoad: ({ location }) => loadVenueList(parseMapPath(location.pathname).mode),
  // Start the list download from the HTML instead of waiting for the scripts
  head: ({ matches }) => ({
    links: [
      {
        rel: "preload",
        as: "fetch",
        href: venueListUrl(LANDING_MODE ?? parseMapPath(matches[matches.length - 1].pathname).mode),
        crossOrigin: "anonymous",
      },
    ],
  }),
  component: MapLayout,
  errorComponent: MapLoadError,
});

function MapLoadError() {
  const { t } = useTranslation();
  return (
    <main className={styles.error}>
      <Text muted>{t("load_error.message")}</Text>
      <Button onClick={() => window.location.reload()}>{t("load_error.reload")}</Button>
    </main>
  );
}

/** Matches the width in _map.module.css */
const PANEL_WIDTH = 384;

function MapLayout() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  // ─── Data Mode and open venue (derived from URL path) ─────────
  // `location` changes on click, `matches` once the target has loaded. Show the target
  // at once if its list is here, otherwise stay on the current category until it is.
  const target = parseMapPath(useRouterState({ select: (s) => s.location.pathname }));
  const activeMatch = useRouterState({ select: (s) => s.matches[s.matches.length - 1] });
  const { mode: dataMode, venueId } = hasVenueList(target.mode)
    ? target
    : parseMapPath(activeMatch.pathname);
  const { venues: allData, cuisines } = getVenueList(dataMode);

  // Details arrive with the detail route, after the panel has opened with the list entry
  const venueMatch =
    venueId && (activeMatch.params as { id?: string }).id === venueId ? activeMatch : null;
  const details = (venueMatch?.loaderData as VenueDetails | null | undefined)?.venue ?? null;
  const detailsFailed = venueMatch?.status === "error";

  // Falls back to the details for a venue that belongs to another category
  const listed = useMemo(
    () => (venueId ? allData.find((r) => r.id === venueId) : undefined),
    [venueId, allData]
  );
  const selectedRestaurant: VenueSummary | null = listed ?? details;

  const [region, setRegion] = useState<RegionFilter>(DEFAULT_REGION);

  // The list, the map and the score filter all use the score of the chosen order
  const [sort, setSort] = useSort();
  const scoreKind = shownScore(sort);
  const rankedVenues = useMemo(() => rankByScore(allData, scoreKind), [allData, scoreKind]);
  const allRestaurants = useMemo(
    () => listedByScore(rankedVenues, scoreKind),
    [rankedVenues, scoreKind]
  );

  // ─── Filter State (via useReducer hook) ────────────────────────
  // First filter by region, then apply other filters
  const regionFiltered = useMemo(() => {
    if (region === "all") return allRestaurants;
    return allRestaurants.filter((r) => r.metroRegion === region);
  }, [region, allRestaurants]);

  const {
    state: filterState,
    dispatch,
    filtered,
    activeFilterCount,
    hasActiveFilters,
  } = useFilters(regionFiltered);

  // ─── UI State ──────────────────────────────────────────────────
  const desktop = useIsDesktop();
  const location = useLocation();
  const changeSort = async (next: SortOption) => {
    // Distance needs a position. Stay on the current order until there is one.
    if (next === "distance" && !location.location && !(await location.locate())) return;
    setSort(next);
  };
  const [filtersOpen, setFiltersOpen] = useState(false);
  // On a phone, the list and the map take turns. On a desktop both show.
  const [mobileView, setMobileView] = useState<"map" | "list">("map");
  const mapHidden = !desktop && mobileView === "list";

  // Opening a place shows it, so the filters step aside
  const selectedId = selectedRestaurant?.id;
  useEffect(() => {
    if (selectedId) setFiltersOpen(false);
  }, [selectedId]);

  const selectVenue = useCallback(
    (venue: VenueSummary) => {
      navigate({ to: VENUE_ROUTES[dataMode], params: { id: venue.id } });
    },
    [navigate, dataMode]
  );

  const closeVenue = useCallback(() => {
    navigate({ to: CATEGORY_ROUTES[dataMode] });
  }, [navigate, dataMode]);

  // Escape closes the panels beside the map. Drawers, dialogs and menus handle their own,
  // so look before they do (capture) and leave the key to them while one is open.
  useEffect(() => {
    if (!desktop) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || document.querySelector(":popover-open")) return;
      if (filtersOpen) setFiltersOpen(false);
      else if (selectedId) closeVenue();
    };
    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", handleKeyDown, { capture: true });
  }, [desktop, filtersOpen, selectedId, closeVenue]);

  // The drawer on a phone opens to half the screen
  const covered = useMemo(
    () =>
      desktop
        ? { right: PANEL_WIDTH, bottom: 0 }
        : { right: 0, bottom: typeof window === "undefined" ? 0 : window.innerHeight / 2 },
    [desktop]
  );

  const filterLabel =
    activeFilterCount > 0
      ? t("header.filter_active", { count: activeFilterCount })
      : t("header.filter");

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <VisuallyHidden>
          <h1>{t("app.title")}</h1>
        </VisuallyHidden>
        <RegionSelect value={region} onChange={setRegion} venues={allRestaurants} />
        <CategoryNav current={target.mode} className={styles.categories} />
        <SortSelect
          value={sort}
          onChange={changeSort}
          distanceDisabled={location.denied}
          className={styles.sort}
        />
        <div className={styles.tools}>
          <VenueSearch venues={rankedVenues} onSelect={selectVenue} />
          <LanguageSwitcher />
          <FeedbackDialog />
          <IconButton
            variant={activeFilterCount > 0 ? "solid" : "outline"}
            label={filterLabel}
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((open) => !open)}
            className={styles.filterButton}
          >
            <SlidersHorizontal aria-hidden />
            {activeFilterCount > 0 && (
              <Badge variant="count" className={styles.filterCount} aria-hidden>
                {activeFilterCount}
              </Badge>
            )}
          </IconButton>
        </div>
      </header>

      <main className={styles.main} data-view={mobileView}>
        <div className={styles.list}>
          <RestaurantList
            restaurants={filtered}
            selectedId={selectedId}
            userLocation={location.location}
            onClearFilters={() => dispatch({ type: "CLEAR_ALL" })}
            dataMode={dataMode}
            sort={sort}
          />
        </div>

        {/* Always rendered, since Leaflet loses its size when it is not displayed */}
        <div className={styles.map} inert={mapHidden}>
          <ClientOnly fallback={<div className={styles.mapPlaceholder} />}>
            <Suspense fallback={<div className={styles.mapPlaceholder} />}>
              <Map
                restaurants={filtered}
                userLocation={location.location}
                selectedRestaurant={selectedRestaurant}
                onSelectRestaurant={selectVenue}
                region={region}
                covered={covered}
              />
            </Suspense>
          </ClientOnly>
          <div className={styles.locate}>
            <LocateButton {...location} />
          </div>
        </div>

        <Button
          size="lg"
          onClick={() => setMobileView(mobileView === "map" ? "list" : "map")}
          className={styles.viewToggle}
        >
          {mobileView === "map" ? <List aria-hidden /> : <MapIcon aria-hidden />}
          {mobileView === "map" ? t("header.list") : t("header.map")}
        </Button>

        <Panel
          open={selectedRestaurant !== null}
          onClose={closeVenue}
          peek={{ handleLabel: t("detail.resize") }}
          className={styles.panel}
        >
          {selectedRestaurant && (
            <RestaurantDetail
              key={selectedRestaurant.id}
              restaurant={details ?? selectedRestaurant}
              detailsFailed={detailsFailed}
            />
          )}
        </Panel>

        <Panel open={filtersOpen} onClose={() => setFiltersOpen(false)} className={styles.panel}>
          <Filters
            state={filterState}
            dispatch={dispatch}
            onClose={() => setFiltersOpen(false)}
            total={regionFiltered.length}
            filtered={filtered.length}
            hasActiveFilters={hasActiveFilters}
            dataMode={dataMode}
            scoreKind={scoreKind}
            cuisines={cuisines}
          />
        </Panel>
      </main>

      {/* Child routes render nothing visible */}
      <Outlet />
    </div>
  );
}
