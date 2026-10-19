"use client";

import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { cities, IBERIA_CENTER_LNG_LAT } from "@/demos/maps/iberia.geojson";
import { restoreMapbox, snapshotMapbox, type MapboxHome } from "@/demos/maps/home-view";
import MapBadge from "@/demos/maps/MapBadge";
import MapboxMissingToken from "../MapboxMissingToken";
import { getMapboxToken } from "../token";

export default function FlyTo() {
  const token = getMapboxToken();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const homeRef = useRef<MapboxHome | null>(null);
  const activeRef = useRef<string | null>(null);
  const [active, setActive] = useState<string | null>(null);
  activeRef.current = active;

  useEffect(() => {
    if (!token) return;
    const el = containerRef.current;
    if (!el) return;

    mapboxgl.accessToken = token;
    const map = new mapboxgl.Map({
      container: el,
      style: "mapbox://styles/mapbox/dark-v11",
      center: IBERIA_CENTER_LNG_LAT,
      zoom: 5,
      pitch: 45,
      attributionControl: false,
    });
    mapRef.current = map;
    homeRef.current = snapshotMapbox(map);
    map.addControl(new mapboxgl.AttributionControl({ compact: true }), "top-right");
    map.addControl(new mapboxgl.NavigationControl({ visualizePitch: true }), "top-left");
    map.addControl(new mapboxgl.ScaleControl({ unit: "metric" }), "top-right");

    map.on("load", () => {
      map.addSource("cities", { type: "geojson", data: { type: "FeatureCollection", features: cities } });
      map.addLayer({
        id: "cities-circle",
        type: "circle",
        source: "cities",
        paint: {
          "circle-radius": 8,
          "circle-color": "#38bdf8",
          "circle-stroke-width": 2,
          "circle-stroke-color": "#e0f2fe",
        },
      });
      for (const city of cities) {
        new mapboxgl.Marker({ color: "#22d3ee" })
          .setLngLat(city.geometry.coordinates as [number, number])
          .setPopup(new mapboxgl.Popup().setText(city.properties.name))
          .addTo(map);
      }
    });
    map.on("click", () => {
      if (!activeRef.current) return;
      setActive(null);
      const home = homeRef.current;
      if (home) restoreMapbox(map, home);
    });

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
  };

  const fly = (name: string) => {
    if (active === name) {
      setActive(null);
      goHome();
      return;
    }
    const city = cities.find((c) => c.properties.name === name);
    if (!city || !mapRef.current) return;
    setActive(name);
    mapRef.current.flyTo({
      center: city.geometry.coordinates as [number, number],
      zoom: 9.5,
      pitch: 55,
      bearing: 20,
      essential: true,
      duration: 1800,
    });
  };

  if (!token) return <MapboxMissingToken />;

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      <div className="absolute left-20 top-16 z-10 flex max-w-[min(100%-6rem,40rem)] flex-wrap gap-2">
        {cities.map((city) => (
          <button
            key={city.properties.name}
            type="button"
            onClick={() => fly(city.properties.name)}
            className={`rounded-full border px-4 py-2 text-sm font-medium sm:text-base ${
              active === city.properties.name
                ? "border-sky-300/50 bg-sky-400/25 text-white"
                : "border-white/15 bg-black/70 text-white"
            }`}
          >
            {city.properties.name}
          </button>
        ))}
      </div>
      <MapBadge
        label="Mapbox · flyTo"
        dot="bg-sky-400"
        onReset={() => {
          setActive(null);
          goHome();
        }}
      />
    </div>
  );
}
