import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useMap } from "react-leaflet";
import L from "leaflet";
import type { ExpressionSpecification, StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import "@maplibre/maplibre-gl-leaflet";

/** OpenFreeMap serves OpenStreetMap data without a key: https://openfreemap.org */
const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";

const ATTRIBUTION =
  '<a href="https://openfreemap.org">OpenFreeMap</a> <a href="https://www.openmaptiles.org/">&copy; OpenMapTiles</a> <a href="https://www.openstreetmap.org/copyright">&copy; OpenStreetMap</a>';

/** Names in the language of the app. The style itself adds local names in other alphabets. */
function withNames(style: StyleSpecification, language: string): StyleSpecification {
  const layers = style.layers.map((layer) => {
    if (layer.type !== "symbol") return layer;
    const text = layer.layout?.["text-field"];
    if (!JSON.stringify(text)?.includes("name_en")) return layer;
    const name: ExpressionSpecification = [
      "coalesce",
      ["get", `name:${language}`],
      ["get", "name:latin"],
      ["get", "name"],
    ];
    return { ...layer, layout: { ...layer.layout, "text-field": name } };
  });
  return { ...style, layers };
}

/** The style is gray. Water and green areas get a light color, pale enough for the markers to stand out. */
const FILLS: Record<string, string> = {
  water: "#b9dcee",
  park: "#d3ebc8",
  landcover_wood: "#cbe5c1",
};

function withColors(style: StyleSpecification): StyleSpecification {
  const layers = style.layers.map((layer) =>
    layer.type === "fill" && FILLS[layer.id]
      ? { ...layer, paint: { ...layer.paint, "fill-color": FILLS[layer.id] } }
      : layer
  );
  return { ...style, layers };
}

/** The background map, drawn below the markers. */
export default function Basemap() {
  const map = useMap();
  const { language } = useTranslation().i18n;

  useEffect(() => {
    let layer: L.MaplibreGL | undefined;
    let cancelled = false;

    fetch(STYLE_URL)
      .then((response) => {
        if (!response.ok) throw new Error(`Status ${response.status}`);
        return response.json();
      })
      .then((style: StyleSpecification) => {
        if (cancelled) return;
        layer = L.maplibreGL({
          style: withColors(withNames(style, language)),
          attributionControl: { customAttribution: ATTRIBUTION },
        }).addTo(map);
      })
      // The markers and the list still work without a background
      .catch((error) => console.error("Could not load the background map:", error));

    return () => {
      cancelled = true;
      layer?.remove();
    };
  }, [map, language]);

  return null;
}
