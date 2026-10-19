"use client";

import { useEffect, useRef } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { restoreMapbox, snapshotMapbox, type MapboxHome } from "@/demos/maps/home-view";
import { CHOROPLETH_BREAKS, colorForMetric, spainCcaa } from "@/demos/maps/spain-ccaa";
import ChoroplethLegend from "@/demos/maps/ChoroplethLegend";
import MapBadge from "@/demos/maps/MapBadge";
import MapboxMissingToken from "../MapboxMissingToken";
import { getMapboxToken } from "../token";

const fillColor: mapboxgl.ExpressionSpecification = [
  "interpolate",
  ["linear"],
  ["get", "metric"],
  CHOROPLETH_BREAKS[0],
  colorForMetric(CHOROPLETH_BREAKS[0]),
  CHOROPLETH_BREAKS[1],
  colorForMetric(CHOROPLETH_BREAKS[1]),
  CHOROPLETH_BREAKS[2],
  colorForMetric(CHOROPLETH_BREAKS[2]),
  CHOROPLETH_BREAKS[3],
  colorForMetric(CHOROPLETH_BREAKS[3]),
  85,
  colorForMetric(85),
];

export default function Choropleth() {
  const token = getMapboxToken();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const homeRef = useRef<MapboxHome | null>(null);

  useEffect(() => {
    if (!token) return;
    const el = containerRef.current;
    if (!el) return;

    mapboxgl.accessToken = token;
    const map = new mapboxgl.Map({
      container: el,
      style: "mapbox://styles/mapbox/dark-v11",
      center: [-3.7, 40.2],
      zoom: 5.2,
      attributionControl: false,
    });
    mapRef.current = map;
    map.addControl(new mapboxgl.AttributionControl({ compact: true }), "top-right");
    map.addControl(new mapboxgl.NavigationControl(), "top-left");
    const popup = new mapboxgl.Popup({ closeButton: false, closeOnClick: false });

    map.on("load", () => {
      map.fitBounds(
        [
          [-18.3, 27.5],
          [3.5, 43.9],
        ],
        { padding: 48, duration: 0 },
      );
      homeRef.current = snapshotMapbox(map);
      map.addSource("ccaa", { type: "geojson", data: spainCcaa, generateId: true });
      map.addLayer({
        id: "ccaa-fill",
        type: "fill",
        source: "ccaa",
        paint: {
          "fill-color": fillColor,
          "fill-opacity": [
            "case",
            ["boolean", ["feature-state", "hover"], false],
            0.95,
            0.78,
          ],
        },
      });
      map.addLayer({
        id: "ccaa-line",
        type: "line",
        source: "ccaa",
        paint: { "line-color": "#0a0a0f", "line-width": 1 },
      });

      let hovered: string | number | undefined;
      map.on("mousemove", "ccaa-fill", (event) => {
        map.getCanvas().style.cursor = "pointer";
        const feature = event.features?.[0];
        if (!feature || feature.id == null || feature.id === hovered) return;
        if (hovered !== undefined) {
          map.setFeatureState({ source: "ccaa", id: hovered }, { hover: false });
        }
        hovered = feature.id;
        map.setFeatureState({ source: "ccaa", id: hovered }, { hover: true });
        const props = feature.properties ?? {};
        popup
          .setLngLat(event.lngLat)
          .setHTML(
            `<strong>${props.name}</strong><br/>${props.metric} <span style="opacity:.7">${props.unit}</span>`,
          )
          .addTo(map);
      });
      map.on("mouseleave", "ccaa-fill", () => {
        map.getCanvas().style.cursor = "";
        popup.remove();
        if (hovered !== undefined) {
          map.setFeatureState({ source: "ccaa", id: hovered }, { hover: false });
          hovered = undefined;
        }
      });
    });

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      popup.remove();
      map.remove();
      mapRef.current = null;
    };
  }, [token]);

  const reset = () => {
    const map = mapRef.current;
    const home = homeRef.current;
    if (map && home) restoreMapbox(map, home);
  };

  if (!token) return <MapboxMissingToken />;

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      <ChoroplethLegend />
      <MapBadge label="Mapbox · choropleth" dot="bg-sky-400" onReset={reset} />
    </div>
  );
}
