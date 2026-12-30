import {
  MapContainer,
  Marker,
  Popup,
  CircleMarker,
  ZoomControl,
  useMap,
  useMapEvents,
} from "react-leaflet";
import { useTranslation } from "react-i18next";
import MarkerClusterGroup from "react-leaflet-cluster";
import L from "leaflet";
import "react-leaflet-cluster/dist/assets/MarkerCluster.css";
import "react-leaflet-cluster/dist/assets/MarkerCluster.Default.css";
import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { VenueSummary } from "../types";
import { scoreColor, scoreStrokeColor } from "../lib/colors";
import { PRELOAD_DELAY } from "../lib/preload";
import type { RankedVenue } from "../lib/sorting";
import type { RegionFilter } from "../lib/regions";
import { getRegionConfig } from "../lib/regions";
import { createHoverCardController, useMediaQuery } from "../ui";
import { VenuePreview } from "./VenuePreview";
import "./Map.css";

// Loads on its own, so the markers don't wait for the map library
const Basemap = lazy(() => import("./Basemap"));

// ─── Marker Constants ────────────────────────────────────────────

// SVG marker factory — creates a pin-shaped marker with the given color
// Base viewBox is 25x41, padding added to prevent stroke clipping
const MARKER_PAD = 2;
const MARKER_W = 24;
const MARKER_H = 37;
const MARKER_ANCHOR_X = Math.round(((12.5 + MARKER_PAD) / (25 + MARKER_PAD * 2)) * MARKER_W);
const MARKER_ANCHOR_Y = Math.round(((41 + MARKER_PAD) / (41 + MARKER_PAD * 2)) * MARKER_H);

// Selected marker is larger with more padding for glow effect
const SELECTED_PAD = 8;
const MARKER_W_SELECTED = 32;
const MARKER_H_SELECTED = 46;
const SELECTED_ANCHOR_X = Math.round(
  ((12.5 + SELECTED_PAD) / (25 + SELECTED_PAD * 2)) * MARKER_W_SELECTED
);
const SELECTED_ANCHOR_Y = Math.round(
  ((41 + SELECTED_PAD) / (41 + SELECTED_PAD * 2)) * MARKER_H_SELECTED
);

// ─── SVG Marker Factories ────────────────────────────────────────

function createMarkerSvg(fill: string, stroke: string): string {
  const p = MARKER_PAD;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${MARKER_W}" height="${MARKER_H}" viewBox="${-p} ${-p} ${25 + p * 2} ${41 + p * 2}">
    <path d="M12.5 0C5.6 0 0 5.6 0 12.5C0 21.9 12.5 41 12.5 41S25 21.9 25 12.5C25 5.6 19.4 0 12.5 0Z" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>
    <circle cx="12.5" cy="12.5" r="5.5" fill="white" opacity="0.95"/>
  </svg>`;
}

function createSelectedMarkerSvg(): string {
  const p = SELECTED_PAD;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${MARKER_W_SELECTED}" height="${MARKER_H_SELECTED}" viewBox="${-p} ${-p} ${25 + p * 2} ${41 + p * 2}">
    <path d="M12.5 0C5.6 0 0 5.6 0 12.5C0 21.9 12.5 41 12.5 41S25 21.9 25 12.5C25 5.6 19.4 0 12.5 0Z" fill="#0f172a" stroke="#000000" stroke-width="2"/>
    <circle cx="12.5" cy="12.5" r="5.5" fill="white" opacity="1"/>
  </svg>`;
}

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

// ─── Static Icons ────────────────────────────────────────────────

const grayIcon = L.icon({
  iconUrl: svgToDataUrl(createMarkerSvg("#94a3b8", "#64748b")),
  iconSize: [MARKER_W, MARKER_H],
  iconAnchor: [MARKER_ANCHOR_X, MARKER_ANCHOR_Y],
  popupAnchor: [1, -MARKER_ANCHOR_Y + 6],
});

// Single black icon for all selected states
const selectedIcon = L.icon({
  iconUrl: svgToDataUrl(createSelectedMarkerSvg()),
  iconSize: [MARKER_W_SELECTED, MARKER_H_SELECTED],
  iconAnchor: [SELECTED_ANCHOR_X, SELECTED_ANCHOR_Y],
  popupAnchor: [1, -SELECTED_ANCHOR_Y + 6],
});

// Cache score-based marker icons (keyed by score rounded to nearest 5)
// NOTE: Cannot use `new Map()` here — the default export `function Map` hoists
// and shadows the global Map constructor, causing a runtime crash.
const scoreIconCache: Record<string, L.Icon> = {};

// ─── Marker Icon Factory ─────────────────────────────────────────

function getMarkerIcon(r: RankedVenue, isSelected: boolean = false): L.Icon {
  // All selected pins use the same black icon
  if (isSelected) {
    return selectedIcon;
  }

  if (r.score == null) {
    return grayIcon;
  }

  // Round to nearest 5 for caching (max 21 unique icons)
  const rounded = Math.round(r.score / 5) * 5;
  const key = String(rounded);

  if (!scoreIconCache[key]) {
    const fill = scoreColor(rounded);
    const stroke = scoreStrokeColor(rounded);
    scoreIconCache[key] = L.icon({
      iconUrl: svgToDataUrl(createMarkerSvg(fill, stroke)),
      iconSize: [MARKER_W, MARKER_H],
      iconAnchor: [MARKER_ANCHOR_X, MARKER_ANCHOR_Y],
      popupAnchor: [1, -MARKER_ANCHOR_Y + 6],
    });
  }

  return scoreIconCache[key];
}

// ─── Map Helper Components ───────────────────────────────────────

type UserLocation = { lat: number; lng: number } | null;

/**
 * Leaflet focuses the map when it is pressed. Safari scrolls to a newly focused element a
 * moment later, and by then the place drawer has the focus, so it scrolled that to full height.
 */
function FocusWithoutScrolling() {
  const map = useMap();

  useEffect(() => {
    const container = map.getContainer();
    container.focus = () => HTMLElement.prototype.focus.call(container, { preventScroll: true });
  }, [map]);

  return null;
}

// Leaflet moves the map to any marker that gets the focus. Closing a place gives the focus
// back to its marker, so the map moved then too. PanToTabbedMarker does it for Tab only.
L.Marker.mergeOptions({ autoPanOnFocus: false });

/** Keeps the marker in view while someone tabs through them */
function PanToTabbedMarker() {
  const map = useMap();

  useEffect(() => {
    const container = map.getContainer();
    const handleKeyUp = ({ key, target }: KeyboardEvent) => {
      if (key !== "Tab" || !(target instanceof HTMLElement)) return;
      if (!target.classList.contains("leaflet-marker-icon")) return;
      const position = map.layerPointToLatLng(L.DomUtil.getPosition(target));
      map.panInside(position, { padding: [40, 40] });
    };
    container.addEventListener("keyup", handleKeyUp);
    return () => container.removeEventListener("keyup", handleKeyUp);
  }, [map]);

  return null;
}

/** Flies to the user's location when it changes */
function FlyToUser({ location }: { location: UserLocation }) {
  const map = useMap();

  useEffect(() => {
    if (location) {
      map.flyTo([location.lat, location.lng], 15, { duration: 1.2 });
    }
  }, [location, map]);

  return null;
}

/** Flies to region center when region changes */
function FlyToRegion({ region }: { region: RegionFilter }) {
  const map = useMap();
  const prevRegion = useRef<RegionFilter>(region);

  useEffect(() => {
    // Only fly if region actually changed (skip initial render and re-renders)
    if (prevRegion.current === region) return;
    prevRegion.current = region;

    const config = getRegionConfig(region);
    map.flyTo(config.center, config.zoom, { duration: 0.8 });
  }, [region, map]);

  return null;
}

/** Flies to approximate IP-based location on initial load (no marker shown) */
function FlyToIPLocation({ enabled }: { enabled: boolean }) {
  const map = useMap();
  const [fetched, setFetched] = useState(false);

  useEffect(() => {
    if (!enabled || fetched) return;
    setFetched(true);

    fetch("https://get.geojs.io/v1/ip/geo.json")
      .then((res) => res.json())
      .then((data) => {
        const lat = parseFloat(data.latitude);
        const lng = parseFloat(data.longitude);
        if (!isNaN(lat) && !isNaN(lng)) {
          map.flyTo([lat, lng], 12, { duration: 0.8 });
        }
      })
      .catch(() => {
        // Silently fail — keep default view
      });
  }, [enabled, fetched, map]);

  return null;
}

/** How much of the map the open panel covers, in pixels. */
export type CoveredArea = { left: number; bottom: number };

/** Pans/zooms map to selected restaurant if not visible or in a cluster */
function PanToSelected({
  restaurant,
  covered,
  clusterGroupRef,
  initialRestaurantId,
}: {
  restaurant: VenueSummary | null;
  covered: CoveredArea;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  clusterGroupRef: React.RefObject<any>;
  initialRestaurantId?: string;
}) {
  const map = useMap();
  const hasHandledFirstRestaurant = useRef(false);
  const { left: coveredLeft, bottom: coveredBottom } = covered;

  useEffect(() => {
    if (!restaurant || restaurant.lat == null || restaurant.lng == null) return;

    const latlng = L.latLng(restaurant.lat, restaurant.lng);
    const clusterGroup = clusterGroupRef.current;

    // Move the place out from under the open panel
    let closed = false;
    const cancel = () => {
      closed = true;
    };
    const uncover = () => {
      if (closed) return;
      const point = map.latLngToContainerPoint(latlng);
      const size = map.getSize();
      const height = size.y - coveredBottom;
      const margin = 40;
      const x = point.x < coveredLeft + margin ? point.x - (coveredLeft + size.x) / 2 : 0;
      const y = point.y > height - margin ? point.y - height / 2 : 0;
      if (x || y) map.panBy([x, y], { duration: 0.3 });
    };

    // If the page loaded with this restaurant, MapContainer already centered on it
    if (!hasHandledFirstRestaurant.current) {
      hasHandledFirstRestaurant.current = true;
      if (restaurant.id === initialRestaurantId) {
        uncover();
        return cancel;
      }
    }

    // Find the marker for this restaurant in the cluster group
    if (clusterGroup) {
      const layers = clusterGroup.getLayers() as L.Marker[];
      const marker = layers.find((layer: L.Marker) => {
        const pos = layer.getLatLng();
        return pos.lat === restaurant.lat && pos.lng === restaurant.lng;
      });

      if (marker) {
        // Use zoomToShowLayer - it handles clustered markers properly
        // If marker is already visible, it just calls the callback
        clusterGroup.zoomToShowLayer(marker, () => {
          setTimeout(uncover, 100);
        });
        return cancel;
      }
    }

    // Fallback: marker not found in cluster group, just pan to location
    const bounds = map.getBounds();
    if (!bounds.contains(latlng)) {
      map.panTo(latlng, { duration: 0.3 });
      setTimeout(uncover, 350);
      return cancel;
    }

    uncover();
    return cancel;
  }, [restaurant, map, coveredLeft, coveredBottom, clusterGroupRef, initialRestaurantId]);

  return null;
}

type VenueMarkerProps = {
  venue: RankedVenue;
  isSelected: boolean;
  onSelect: (venue: RankedVenue) => void;
  onEnter: (venue: RankedVenue, marker: HTMLElement | undefined) => void;
  onLeave: () => void;
};

/**
 * One place on the map. There are thousands, so they only update when they change: pass props
 * that stay the same between renders. A new `position` array, even with the same numbers, makes
 * Leaflet move the marker and work out its clusters again, which froze the page on every click.
 */
const VenueMarker = memo(function VenueMarker({
  venue,
  isSelected,
  onSelect,
  onEnter,
  onLeave,
}: VenueMarkerProps) {
  const position = useMemo((): [number, number] => [venue.lat!, venue.lng!], [venue]);
  const eventHandlers = useMemo(
    () => ({
      click: () => onSelect(venue),
      mouseover: (e: L.LeafletMouseEvent) => {
        // The details of the selected place are already open
        if (!isSelected) onEnter(venue, e.target.getElement());
      },
      mouseout: onLeave,
    }),
    [venue, isSelected, onSelect, onEnter, onLeave]
  );
  return (
    <Marker
      position={position}
      icon={getMarkerIcon(venue, isSelected)}
      alt={venue.name}
      zIndexOffset={isSelected ? 1000 : 0}
      riseOnHover
      eventHandlers={eventHandlers}
    />
  );
});

/** The places move away from under the pointer, and the preview with them */
function HidePreviewOnMove({ onMove }: { onMove: () => void }) {
  useMapEvents({ movestart: onMove, zoomstart: onMove });
  return null;
}

// ─── Main Map Component ──────────────────────────────────────────

type MapProps = {
  restaurants: RankedVenue[];
  userLocation: UserLocation;
  selectedRestaurant?: VenueSummary | null;
  onSelectRestaurant?: (restaurant: VenueSummary) => void;
  /** The pointer has rested on a place, so it is likely to be opened */
  onPreloadRestaurant?: (restaurant: VenueSummary) => void;
  region: RegionFilter;
  covered: CoveredArea;
};

// Zoom level for viewing a single restaurant
const RESTAURANT_ZOOM = 16;

export default function Map({
  restaurants,
  userLocation,
  selectedRestaurant,
  onSelectRestaurant,
  onPreloadRestaurant,
  region,
  covered,
}: MapProps) {
  const { t } = useTranslation();
  const regionConfig = getRegionConfig(region);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const clusterGroupRef = useRef<any>(null);

  // Track the initial restaurant ID (captured once on mount)
  const initialRestaurantId = useRef<string | undefined>(selectedRestaurant?.id);

  // On initial load with a selected restaurant, center on it
  const initialCenter: [number, number] =
    initialRestaurantId.current &&
    selectedRestaurant?.lat != null &&
    selectedRestaurant?.lng != null
      ? [selectedRestaurant.lat, selectedRestaurant.lng]
      : regionConfig.center;
  const initialZoom = initialRestaurantId.current ? RESTAURANT_ZOOM : regionConfig.zoom;

  // One preview for all places. A tap has no hover, and opens the place at once.
  const canHover = useMediaQuery("(hover: hover)");
  const [preview] = useState(() => createHoverCardController<RankedVenue>());
  const preloadTimer = useRef<number>(undefined);
  const hidePreview = useCallback(() => {
    window.clearTimeout(preloadTimer.current);
    preview.close();
  }, [preview]);
  useEffect(() => () => window.clearTimeout(preloadTimer.current), []);

  const selectVenue = useCallback(
    (venue: RankedVenue) => {
      hidePreview();
      onSelectRestaurant?.(venue);
    },
    [hidePreview, onSelectRestaurant]
  );

  const enterVenue = useCallback(
    (venue: RankedVenue, anchor: HTMLElement | undefined) => {
      if (!canHover) return;
      void preview.open({ payload: venue, anchor });
      window.clearTimeout(preloadTimer.current);
      preloadTimer.current = window.setTimeout(() => onPreloadRestaurant?.(venue), PRELOAD_DELAY);
    },
    [canHover, preview, onPreloadRestaurant]
  );

  return (
    <MapContainer
      center={initialCenter}
      zoom={initialZoom}
      maxZoom={18}
      zoomControl={false}
      style={{ height: "100%", width: "100%" }}
    >
      <Suspense fallback={null}>
        <Basemap />
      </Suspense>

      {/* On the side that panels do not cover */}
      <ZoomControl
        position="topright"
        zoomInTitle={t("map.zoom_in")}
        zoomOutTitle={t("map.zoom_out")}
      />

      <FocusWithoutScrolling />
      <PanToTabbedMarker />
      <HidePreviewOnMove onMove={hidePreview} />
      <VenuePreview controller={preview} />
      <FlyToIPLocation enabled={region === "all" && !initialRestaurantId.current} />
      <FlyToRegion region={region} />
      <FlyToUser location={userLocation} />

      {/* User location indicator */}
      {userLocation && (
        <>
          {/* Outer pulse ring */}
          <CircleMarker
            center={[userLocation.lat, userLocation.lng]}
            radius={24}
            pathOptions={{
              color: "#3b82f6",
              fillColor: "#3b82f6",
              fillOpacity: 0.1,
              weight: 1,
              opacity: 0.3,
            }}
          />
          {/* Inner dot */}
          <CircleMarker
            center={[userLocation.lat, userLocation.lng]}
            radius={8}
            pathOptions={{
              color: "#ffffff",
              fillColor: "#3b82f6",
              fillOpacity: 1,
              weight: 3,
              opacity: 1,
            }}
          >
            <Popup>{t("location.here")}</Popup>
          </CircleMarker>
        </>
      )}

      {/* Restaurant markers */}
      <MarkerClusterGroup
        ref={clusterGroupRef}
        chunkedLoading
        maxClusterRadius={60}
        disableClusteringAtZoom={14}
        zoomToBoundsOnClick={false}
        spiderfyOnMaxZoom={false}
        showCoverageOnHover
        eventHandlers={{
          clusterclick: (e: L.LeafletEvent) => {
            const cluster = e.propagatedFrom;
            const bounds = cluster.getBounds();
            // Zoom to cluster bounds, ensuring we reach zoom 14+ where pins show individually
            e.target._map.fitBounds(bounds, { maxZoom: 16, padding: [40, 40] });
          },
        }}
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        iconCreateFunction={(cluster: any) => {
          const count = cluster.getChildCount();
          // Small clusters (< 10): smaller, more subtle appearance
          if (count < 10) {
            return L.divIcon({
              html: `<span>${count}</span>`,
              className: "custom-cluster-icon custom-cluster-small",
              iconSize: L.point(28, 28),
            });
          }
          const size = count < 50 ? 40 : count < 100 ? 48 : 56;
          return L.divIcon({
            html: `<span>${count}</span>`,
            className: "custom-cluster-icon",
            iconSize: L.point(size, size),
          });
        }}
      >
        {restaurants.map((r) => (
          <VenueMarker
            key={r.id}
            venue={r}
            isSelected={selectedRestaurant?.id === r.id}
            onSelect={selectVenue}
            onEnter={enterVenue}
            onLeave={hidePreview}
          />
        ))}
      </MarkerClusterGroup>

      {/* After the markers, so that the marker of a newly added place is there to zoom to */}
      <PanToSelected
        restaurant={selectedRestaurant ?? null}
        covered={covered}
        clusterGroupRef={clusterGroupRef}
        initialRestaurantId={initialRestaurantId.current}
      />
    </MapContainer>
  );
}
