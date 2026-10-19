"use client";

import { useEffect, useRef } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { IBERIA_CENTER_LNG_LAT } from "@/demos/maps/iberia.geojson";
import DataPanel from "@/demos/maps/DataPanel";
import { restoreMapbox, snapshotMapbox, type MapboxHome } from "@/demos/maps/home-view";
import { largePoints } from "@/demos/maps/large-points";
import MapBadge from "@/demos/maps/MapBadge";
import MapboxMissingToken from "../MapboxMissingToken";
import { getMapboxToken } from "../token";

export default function LargeGeoJson() {
  const token = getMapboxToken();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const homeRef = useRef<MapboxHome | null>(null);
  const count = largePoints().features.length;

  useEffect(() => {
    if (!token) return;
    const el = containerRef.current;
    if (!el) return;

    mapboxgl.accessToken = token;
    const map = new mapboxgl.Map({
      container: el,
      style: "mapbox://styles/mapbox/dark-v11",
      center: IBERIA_CENTER_LNG_LAT,
      zoom: 5.4,
      attributionControl: false,
    });
    mapRef.current = map;
    homeRef.current = snapshotMapbox(map);
    map.addControl(new mapboxgl.AttributionControl({ compact: true }), "top-right");
    map.addControl(new mapboxgl.NavigationControl(), "top-right");

    map.on("load", () => {
      map.addSource("points", { type: "geojson", data: largePoints() });
      map.addLayer({
        id: "points-circle",
        type: "circle",
        source: "points",
        paint: {
          "circle-radius": 3,
          "circle-opacity": 0.55,
          "circle-color": ["match", ["get", "group"], 0, "#22d3ee", 1, "#38bdf8", "#a78bfa"],
        },
      });
    });

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(el);
    return () => {
      ro.disconnect();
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
      <DataPanel title="Large GeoJSON">
        <p>{count.toLocaleString()} points</p>
        <p className="mt-1 text-xs text-white/50">One GeoJSON source · GPU circles</p>
      </DataPanel>
      <MapBadge label="Mapbox · 8k GeoJSON" dot="bg-sky-400" onReset={reset} />
    </div>
  );
}
