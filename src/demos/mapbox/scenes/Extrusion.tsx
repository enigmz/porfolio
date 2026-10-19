"use client";

import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { restoreMapbox, snapshotMapbox, type MapboxHome } from "@/demos/maps/home-view";
import MapBadge from "@/demos/maps/MapBadge";
import MapboxMissingToken from "../MapboxMissingToken";
import { getMapboxToken } from "../token";

const CITIES = [
  { name: "Madrid", center: [-3.7038, 40.419] as [number, number], bearing: -18 },
  { name: "Barcelona", center: [2.1734, 41.3851] as [number, number], bearing: 12 },
  { name: "Lisbon", center: [-9.1393, 38.7139] as [number, number], bearing: 28 },
];

function addBuildings(map: mapboxgl.Map) {
  if (map.getLayer("portfolio-3d-buildings")) return;
  const style = map.getStyle();
  const labelLayerId = style?.layers?.find(
    (layer) => layer.type === "symbol" && Boolean(layer.layout && "text-field" in layer.layout),
  )?.id;

  map.addLayer(
    {
      id: "portfolio-3d-buildings",
      source: "composite",
      "source-layer": "building",
      filter: ["==", ["get", "extrude"], "true"],
      type: "fill-extrusion",
      minzoom: 14,
      paint: {
        "fill-extrusion-color": [
          "interpolate",
          ["linear"],
          ["get", "height"],
          0,
          "#0e7490",
          40,
          "#22d3ee",
          120,
          "#e0f2fe",
        ],
        "fill-extrusion-height": ["get", "height"],
        "fill-extrusion-base": ["get", "min_height"],
        "fill-extrusion-opacity": 0.85,
      },
    },
    labelLayerId,
  );
}

export default function Extrusion() {
  const token = getMapboxToken();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const homeRef = useRef<MapboxHome | null>(null);
  const [active, setActive] = useState(CITIES[0].name);

  useEffect(() => {
    if (!token) return;
    const el = containerRef.current;
    if (!el) return;

    mapboxgl.accessToken = token;
    const start = CITIES[0];
    const map = new mapboxgl.Map({
      container: el,
      style: "mapbox://styles/mapbox/dark-v11",
      center: start.center,
      zoom: 16.1,
      pitch: 62,
      bearing: start.bearing,
      attributionControl: false,
    });
    mapRef.current = map;
    homeRef.current = snapshotMapbox(map);
    map.addControl(new mapboxgl.AttributionControl({ compact: true }), "top-right");
    map.addControl(new mapboxgl.NavigationControl({ visualizePitch: true }), "top-right");

    map.on("style.load", () => addBuildings(map));

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, [token]);

  const goHome = () => {
    const map = mapRef.current;
    const home = homeRef.current;
    if (map && home) restoreMapbox(map, home);
    setActive(CITIES[0].name);
  };

  const fly = (name: string) => {
    if (active === name) {
      goHome();
      return;
    }
    const city = CITIES.find((item) => item.name === name);
    const map = mapRef.current;
    if (!city || !map) return;
    setActive(name);
    map.flyTo({
      center: city.center,
      zoom: 16.1,
      pitch: 62,
      bearing: city.bearing,
      essential: true,
      duration: 2200,
    });
  };

  if (!token) return <MapboxMissingToken />;

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      <div className="absolute left-4 top-16 z-10 flex flex-wrap gap-2">
        {CITIES.map((city) => (
          <button
            key={city.name}
            type="button"
            onClick={() => fly(city.name)}
            className={`rounded-full border px-4 py-2 text-sm font-medium sm:text-base ${
              active === city.name
                ? "border-sky-300/50 bg-sky-400/25 text-white"
                : "border-white/15 bg-black/70 text-white"
            }`}
          >
            {city.name}
          </button>
        ))}
      </div>
      <MapBadge label="Mapbox · fill-extrusion" dot="bg-sky-400" onReset={goHome} />
    </div>
  );
}
