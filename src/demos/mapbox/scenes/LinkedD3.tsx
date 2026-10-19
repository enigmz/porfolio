"use client";

import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { restoreMapbox, snapshotMapbox, type MapboxHome } from "@/demos/maps/home-view";
import { CHOROPLETH_BREAKS, colorForMetric, spainCcaa } from "@/demos/maps/spain-ccaa";
import LinkedBars from "@/demos/maps/LinkedBars";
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

export default function LinkedD3() {
  const token = getMapboxToken();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const popupRef = useRef<mapboxgl.Popup | null>(null);
  const homeRef = useRef<MapboxHome | null>(null);
  const selectedRef = useRef<string | null>(null);
  const hadSelection = useRef(false);
  const [selected, setSelected] = useState<string | null>(null);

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
    map.addControl(new mapboxgl.NavigationControl(), "top-right");
    const popup = new mapboxgl.Popup({ closeButton: false, closeOnClick: false });
    popupRef.current = popup;

    map.on("load", () => {
      map.fitBounds(
        [
          [-18.3, 27.5],
          [3.5, 43.9],
        ],
        { padding: { top: 80, left: 340, right: 40, bottom: 80 }, duration: 0 },
      );
      homeRef.current = snapshotMapbox(map);
      map.addSource("ccaa", { type: "geojson", data: spainCcaa, promoteId: "name" });
      map.addLayer({
        id: "ccaa-fill",
        type: "fill",
        source: "ccaa",
        paint: {
          "fill-color": fillColor,
          "fill-opacity": [
            "case",
            ["boolean", ["feature-state", "selected"], false],
            0.95,
            ["boolean", ["feature-state", "dim"], false],
            0.28,
            0.78,
          ],
        },
      });
      map.addLayer({
        id: "ccaa-line",
        type: "line",
        source: "ccaa",
        paint: {
          "line-color": ["case", ["boolean", ["feature-state", "selected"], false], "#fff", "#0a0a0f"],
          "line-width": ["case", ["boolean", ["feature-state", "selected"], false], 2, 1],
        },
      });
      map.on("click", "ccaa-fill", (event) => {
        const name = event.features?.[0]?.properties?.name as string | undefined;
        if (!name) return;
        setSelected((current) => (current === name ? null : name));
      });
      map.on("click", (event) => {
        const hits = map.queryRenderedFeatures(event.point, { layers: ["ccaa-fill"] });
        if (!hits.length) setSelected(null);
      });
      map.on("mouseenter", "ccaa-fill", () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", "ccaa-fill", () => {
        map.getCanvas().style.cursor = "";
      });
    });

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      popup.remove();
      popupRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, [token]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map?.getSource("ccaa")) return;
    if (selectedRef.current) {
      map.setFeatureState({ source: "ccaa", id: selectedRef.current }, { selected: false });
    }
    for (const feature of spainCcaa.features) {
      map.setFeatureState(
        { source: "ccaa", id: feature.properties.name },
        { dim: Boolean(selected && feature.properties.name !== selected) },
      );
    }
    selectedRef.current = selected;
    if (!selected) {
      popupRef.current?.remove();
      if (hadSelection.current) {
        const home = homeRef.current;
        if (home) restoreMapbox(map, home);
      }
      hadSelection.current = false;
      return;
    }
    hadSelection.current = true;
    map.setFeatureState({ source: "ccaa", id: selected }, { selected: true });
    const match = spainCcaa.features.find((feature) => feature.properties.name === selected);
    const ring = match?.geometry.coordinates[0];
    if (match && ring?.[0] && popupRef.current) {
      popupRef.current
        .setLngLat(ring[0] as [number, number])
        .setHTML(`<strong>${selected}</strong><br/>${match.properties.metric} remote-work index`)
        .addTo(map);
    }
  }, [selected]);

  if (!token) return <MapboxMissingToken />;

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      <LinkedBars
        selected={selected}
        onSelect={(name) => setSelected((current) => (current === name ? null : name))}
      />
      <MapBadge
        label="Mapbox · map + D3"
        dot="bg-sky-400"
        onReset={() => {
          setSelected(null);
          const map = mapRef.current;
          const home = homeRef.current;
          if (map && home) restoreMapbox(map, home);
        }}
      />
    </div>
  );
}
