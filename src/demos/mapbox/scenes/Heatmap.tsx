"use client";

import { useEffect, useRef } from "react";
import mapboxgl from "mapbox-gl";
import type { Feature, FeatureCollection, Point } from "geojson";
import "mapbox-gl/dist/mapbox-gl.css";
import { cities } from "@/demos/maps/iberia.geojson";
import { restoreMapbox, snapshotMapbox, type MapboxHome } from "@/demos/maps/home-view";
import MapBadge from "@/demos/maps/MapBadge";
import MapboxMissingToken from "../MapboxMissingToken";
import { getMapboxToken } from "../token";

function scatterPoints(): FeatureCollection<Point, { weight: number }> {
  const features: Feature<Point, { weight: number }>[] = [];
  for (const city of cities) {
    const [lng, lat] = city.geometry.coordinates;
    const n = Math.round(city.properties.visitors / 80);
    for (let i = 0; i < n; i++) {
      features.push({
        type: "Feature",
        properties: { weight: 0.4 + Math.random() * 0.6 },
        geometry: {
          type: "Point",
          coordinates: [lng + (Math.random() - 0.5) * 0.7, lat + (Math.random() - 0.5) * 0.5],
        },
      });
    }
  }
  return { type: "FeatureCollection", features };
}

export default function Heatmap() {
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
      zoom: 5.4,
      attributionControl: false,
    });
    mapRef.current = map;
    homeRef.current = snapshotMapbox(map);
    map.addControl(new mapboxgl.AttributionControl({ compact: true }), "top-right");
    map.addControl(new mapboxgl.NavigationControl(), "top-left");

    map.on("load", () => {
      map.addSource("heat", { type: "geojson", data: scatterPoints() });
      map.addLayer({
        id: "heat-layer",
        type: "heatmap",
        source: "heat",
        maxzoom: 9,
        paint: {
          "heatmap-weight": ["get", "weight"],
          "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 4, 0.6, 8, 2],
          "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 4, 18, 8, 36],
          "heatmap-color": [
            "interpolate",
            ["linear"],
            ["heatmap-density"],
            0,
            "rgba(14,165,233,0)",
            0.2,
            "#0ea5e9",
            0.5,
            "#22d3ee",
            0.8,
            "#f59e0b",
            1,
            "#f472b6",
          ],
        },
      });
      map.addLayer({
        id: "heat-points",
        type: "circle",
        source: "heat",
        minzoom: 7,
        paint: {
          "circle-radius": 3,
          "circle-color": "#67e8f9",
          "circle-opacity": ["interpolate", ["linear"], ["zoom"], 7, 0, 9, 0.85],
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
      <MapBadge label="Mapbox · heatmap" dot="bg-sky-400" onReset={reset} />
    </div>
  );
}
