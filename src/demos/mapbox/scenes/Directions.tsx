"use client";

import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { IBERIA_CENTER_LNG_LAT } from "@/demos/maps/iberia.geojson";
import { restoreMapbox, snapshotMapbox, type MapboxHome } from "@/demos/maps/home-view";
import MapBadge from "@/demos/maps/MapBadge";
import RoutePanel from "@/demos/maps/RoutePanel";
import {
  cityLngLat,
  fetchMapboxRoute,
  type LngLat,
  type RouteResult,
} from "@/demos/maps/routing";
import MapboxMissingToken from "../MapboxMissingToken";
import { getMapboxToken } from "../token";

const EMPTY_LINE = {
  type: "Feature" as const,
  properties: {},
  geometry: { type: "LineString" as const, coordinates: [] as [number, number][] },
};

function paintRoute(map: mapboxgl.Map, route: RouteResult, from: LngLat, to: LngLat) {
  const line = map.getSource("route") as mapboxgl.GeoJSONSource | undefined;
  const ends = map.getSource("ends") as mapboxgl.GeoJSONSource | undefined;
  if (!line || !ends) return;
  line.setData({ type: "Feature", properties: {}, geometry: route.geometry });
  ends.setData({
    type: "FeatureCollection",
    features: [
      { type: "Feature", properties: { role: "origin" }, geometry: { type: "Point", coordinates: from } },
      { type: "Feature", properties: { role: "dest" }, geometry: { type: "Point", coordinates: to } },
    ],
  });
  const bounds = route.geometry.coordinates.reduce(
    (box, coord) => box.extend(coord as [number, number]),
    new mapboxgl.LngLatBounds(from, to),
  );
  map.fitBounds(bounds, {
    padding: { top: 80, left: 320, right: 40, bottom: 96 },
    duration: 1000,
  });
}

export default function Directions() {
  const token = getMapboxToken();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const homeRef = useRef<MapboxHome | null>(null);
  const pendingRef = useRef<{ route: RouteResult; from: LngLat; to: LngLat } | null>(null);
  const [origin, setOrigin] = useState("Madrid");
  const [dest, setDest] = useState("Barcelona");
  const [result, setResult] = useState<RouteResult | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    const el = containerRef.current;
    if (!el) return;

    mapboxgl.accessToken = token;
    const map = new mapboxgl.Map({
      container: el,
      style: "mapbox://styles/mapbox/dark-v11",
      center: IBERIA_CENTER_LNG_LAT,
      zoom: 5.2,
      attributionControl: false,
    });
    mapRef.current = map;
    homeRef.current = snapshotMapbox(map);
    map.addControl(new mapboxgl.AttributionControl({ compact: true }), "top-right");
    map.addControl(new mapboxgl.NavigationControl(), "top-right");

    map.on("load", () => {
      map.addSource("route", { type: "geojson", data: EMPTY_LINE });
      map.addSource("ends", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "route-line",
        type: "line",
        source: "route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#22d3ee", "line-width": 4 },
      });
      map.addLayer({
        id: "ends-circle",
        type: "circle",
        source: "ends",
        paint: {
          "circle-radius": 7,
          "circle-color": ["match", ["get", "role"], "origin", "#22d3ee", "#fbbf24"],
          "circle-stroke-width": 2,
          "circle-stroke-color": "#ecfeff",
        },
      });
      const pending = pendingRef.current;
      if (pending) paintRoute(map, pending.route, pending.from, pending.to);
    });

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, [token]);

  useEffect(() => {
    if (!token) return;
    const from = cityLngLat(origin);
    const to = cityLngLat(dest);
    if (!from || !to || origin === dest) {
      setResult(null);
      setStatus("error");
      setError("Pick two different cities");
      return;
    }

    const ac = new AbortController();
    setStatus("loading");
    setError(null);
    fetchMapboxRoute(token, from, to, ac.signal)
      .then((route) => {
        setResult(route);
        setStatus("ready");
        pendingRef.current = { route, from, to };
        const map = mapRef.current;
        if (map) paintRoute(map, route, from, to);
      })
      .catch((err: unknown) => {
        if (ac.signal.aborted) return;
        setResult(null);
        setStatus("error");
        setError(err instanceof Error ? err.message : "Route failed");
      });

    return () => ac.abort();
  }, [token, origin, dest]);

  if (!token) return <MapboxMissingToken />;

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      <RoutePanel
        origin={origin}
        dest={dest}
        onOrigin={setOrigin}
        onDest={setDest}
        result={result}
        status={status}
        error={error}
        engine="Mapbox Directions API · driving"
      />
      <MapBadge
        label="Mapbox · directions"
        dot="bg-sky-400"
        onReset={() => {
          const map = mapRef.current;
          const home = homeRef.current;
          if (map && home) restoreMapbox(map, home);
        }}
      />
    </div>
  );
}
