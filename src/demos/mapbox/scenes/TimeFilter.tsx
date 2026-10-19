"use client";

import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { IBERIA_CENTER_LNG_LAT } from "@/demos/maps/iberia.geojson";
import { restoreMapbox, snapshotMapbox, type MapboxHome } from "@/demos/maps/home-view";
import MapBadge from "@/demos/maps/MapBadge";
import { eventsInMonth, timeEvents } from "@/demos/maps/time-events";
import TimeSlider from "@/demos/maps/TimeSlider";
import MapboxMissingToken from "../MapboxMissingToken";
import { getMapboxToken } from "../token";

export default function TimeFilter() {
  const token = getMapboxToken();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const homeRef = useRef<MapboxHome | null>(null);
  const [month, setMonth] = useState(0);
  const total = timeEvents().features.length;
  const visible = eventsInMonth(month).features.length;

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
      map.addSource("events", { type: "geojson", data: eventsInMonth(0) });
      map.addLayer({
        id: "events-circle",
        type: "circle",
        source: "events",
        paint: {
          "circle-radius": 6,
          "circle-stroke-width": 1,
          "circle-stroke-color": "#0a0a0f",
          "circle-color": [
            "match",
            ["get", "kind"],
            "open",
            "#22d3ee",
            "close",
            "#f472b6",
            "#fbbf24",
          ],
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

  useEffect(() => {
    const source = mapRef.current?.getSource("events") as mapboxgl.GeoJSONSource | undefined;
    source?.setData(eventsInMonth(month));
  }, [month]);

  if (!token) return <MapboxMissingToken />;

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      <TimeSlider month={month} onChange={setMonth} visible={visible} total={total} />
      <MapBadge
        label="Mapbox · time filter"
        dot="bg-sky-400"
        onReset={() => {
          setMonth(0);
          const map = mapRef.current;
          const home = homeRef.current;
          if (map && home) restoreMapbox(map, home);
        }}
      />
    </div>
  );
}
