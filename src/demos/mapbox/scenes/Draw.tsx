"use client";

import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import MapboxDraw from "@mapbox/mapbox-gl-draw";
import "mapbox-gl/dist/mapbox-gl.css";
import "@mapbox/mapbox-gl-draw/dist/mapbox-gl-draw.css";
import { IBERIA_CENTER_LNG_LAT } from "@/demos/maps/iberia.geojson";
import { enhanceControlLabels } from "@/demos/maps/control-flyout";
import "@/demos/maps/control-flyout.css";
import GeoJsonPreview from "@/demos/maps/GeoJsonPreview";
import {
  geoJsonTextEquals,
  toDrawFeatureCollection,
  type EditableFeatureCollection,
} from "@/demos/maps/geojson-edit";
import { restoreMapbox, snapshotMapbox, type MapboxHome } from "@/demos/maps/home-view";
import MapBadge from "@/demos/maps/MapBadge";
import MapboxMissingToken from "../MapboxMissingToken";
import { getMapboxToken } from "../token";

const EMPTY = { type: "FeatureCollection", features: [] };

export default function Draw() {
  const token = getMapboxToken();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const homeRef = useRef<MapboxHome | null>(null);
  const drawRef = useRef<MapboxDraw | null>(null);
  const applyingRef = useRef(false);
  const [geojson, setGeojson] = useState<unknown>(EMPTY);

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
    map.addControl(new mapboxgl.NavigationControl(), "top-left");

    const draw = new MapboxDraw({
      displayControlsDefault: false,
      controls: {
        point: true,
        line_string: true,
        polygon: true,
        trash: true,
      },
    });
    map.addControl(draw, "top-left");
    drawRef.current = draw;
    el.classList.add("map-draw-flyouts");

    const drawGroup = el.querySelector(".mapbox-gl-draw_ctrl-draw-btn")?.parentElement;
    const clearAll = document.createElement("button");
    clearAll.type = "button";
    clearAll.className = "mapbox-gl-draw_ctrl-draw-btn mapbox-gl-draw_clear-all";
    clearAll.title = "Clear all";
    clearAll.setAttribute("aria-label", "Clear all");
    const clearMap = () => {
      draw.deleteAll();
      draw.changeMode("simple_select");
      setGeojson(EMPTY);
    };
    clearAll.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      clearMap();
    });
    drawGroup?.appendChild(clearAll);
    enhanceControlLabels(el);

    const sync = () => {
      if (applyingRef.current) return;
      setGeojson(draw.getAll());
    };
    map.on("draw.create", sync);
    map.on("draw.update", sync);
    map.on("draw.delete", sync);

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      drawRef.current = null;
    };
  }, [token]);

  const applyGeoJson = (next: EditableFeatureCollection) => {
    const draw = drawRef.current;
    if (!draw) return "Map is not ready";
    const prepared = toDrawFeatureCollection(next);
    if ("error" in prepared) return prepared.error;
    if (geoJsonTextEquals(prepared.data, draw.getAll())) return;

    applyingRef.current = true;
    try {
      draw.deleteAll();
      if (prepared.data.features.length > 0) {
        draw.add(prepared.data);
      }
      setGeojson(draw.getAll());
    } finally {
      applyingRef.current = false;
    }
  };

  const reset = () => {
    const map = mapRef.current;
    const home = homeRef.current;
    if (map && home) restoreMapbox(map, home);
  };

  if (!token) return <MapboxMissingToken />;

  return (
    <div className="flex h-full min-h-0 w-full">
      <div className="relative min-h-0 min-w-0 flex-1">
        <div ref={containerRef} className="h-full w-full" />
        <MapBadge label="Mapbox · draw → GeoJSON" dot="bg-sky-400" onReset={reset} />
      </div>
      <GeoJsonPreview data={geojson} onChange={applyGeoJson} />
    </div>
  );
}
