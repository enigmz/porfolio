"use client";

import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import { PMTiles } from "pmtiles";
import "mapbox-gl/dist/mapbox-gl.css";
import DataPanel from "@/demos/maps/DataPanel";
import { restoreMapbox, snapshotMapbox, type MapboxHome } from "@/demos/maps/home-view";
import MapBadge from "@/demos/maps/MapBadge";
import {
  headerSummary,
  loadVisibleFeatures,
  PMTILES_URL,
} from "@/demos/maps/pmtiles-source";
import MapboxMissingToken from "../MapboxMissingToken";
import { getMapboxToken } from "../token";

const EMPTY = { type: "FeatureCollection" as const, features: [] };

export default function Pmtiles() {
  const token = getMapboxToken();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const homeRef = useRef<MapboxHome | null>(null);
  const [info, setInfo] = useState("Loading archive…");
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!token) return;
    const el = containerRef.current;
    if (!el) return;

    mapboxgl.accessToken = token;
    const map = new mapboxgl.Map({
      container: el,
      style: "mapbox://styles/mapbox/dark-v11",
      center: [-98.6, 39.8],
      zoom: 4,
      attributionControl: false,
    });
    mapRef.current = map;
    map.addControl(new mapboxgl.AttributionControl({ compact: true }), "top-right");
    map.addControl(new mapboxgl.NavigationControl(), "top-right");

    const archive = new PMTiles(PMTILES_URL);
    let cancelled = false;
    let controller: AbortController | null = null;

    const refresh = async () => {
      if (!map.getSource("pmtiles")) return;
      controller?.abort();
      controller = new AbortController();
      const bounds = map.getBounds();
      try {
        const header = await archive.getHeader();
        if (cancelled) return;
        const summary = headerSummary(header);
        const data = await loadVisibleFeatures(
          archive,
          header,
          {
            west: bounds.getWest(),
            south: bounds.getSouth(),
            east: bounds.getEast(),
            north: bounds.getNorth(),
          },
          map.getZoom(),
          controller.signal,
        );
        if (cancelled) return;
        (map.getSource("pmtiles") as mapboxgl.GeoJSONSource).setData(data);
        setCount(data.features.length);
        setInfo(`${summary.tileType} · z${summary.zoom} · ${summary.tiles.toLocaleString()} tiles`);
      } catch (error) {
        if (controller.signal.aborted || cancelled) return;
        setInfo(error instanceof Error ? error.message : "PMTiles failed");
      }
    };

    map.on("load", () => {
      map.addSource("pmtiles", { type: "geojson", data: EMPTY });
      map.addLayer({
        id: "pmtiles-fill",
        type: "fill",
        source: "pmtiles",
        paint: { "fill-color": "#22d3ee", "fill-opacity": 0.28 },
      });
      map.addLayer({
        id: "pmtiles-line",
        type: "line",
        source: "pmtiles",
        paint: { "line-color": "#67e8f9", "line-width": 0.6 },
      });
      void archive.getHeader().then((header) => {
        if (cancelled) return;
        map.jumpTo({
          center: [header.centerLon, header.centerLat],
          zoom: Math.max(header.centerZoom, 4),
        });
        homeRef.current = snapshotMapbox(map);
        void refresh();
      });
    });
    map.on("moveend", () => void refresh());

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(el);
    return () => {
      cancelled = true;
      controller?.abort();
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
      <DataPanel title="PMTiles">
        <p>{info}</p>
        <p className="mt-1 text-xs text-white/50">{count.toLocaleString()} features in view</p>
        <p className="mt-1 text-xs text-white/40">Decoded MVT → GeoJSON source</p>
      </DataPanel>
      <MapBadge label="Mapbox · PMTiles" dot="bg-sky-400" onReset={reset} />
    </div>
  );
}
