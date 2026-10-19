"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { restoreLeaflet, snapshotLeaflet, type LeafletHome } from "@/demos/maps/home-view";
import MapBadge from "@/demos/maps/MapBadge";
import { EVENT_COLORS, eventsInMonth, timeEvents } from "@/demos/maps/time-events";
import TimeSlider from "@/demos/maps/TimeSlider";
import { LEAFLET_DARK_CLASS, osmLayer } from "../tiles";

export default function TimeFilter() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const homeRef = useRef<LeafletHome | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const [month, setMonth] = useState(0);
  const total = timeEvents().features.length;
  const visible = eventsInMonth(month).features.length;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    el.classList.add(LEAFLET_DARK_CLASS);
    const map = L.map(el, { attributionControl: false, preferCanvas: true }).setView([40.2, -3.7], 6);
    osmLayer().addTo(map);
    L.control.attribution({ position: "topright" }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    homeRef.current = snapshotLeaflet(map);

    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    layer.clearLayers();
    const canvas = L.canvas({ padding: 0.2 });
    for (const feature of eventsInMonth(month).features) {
      const [lng, lat] = feature.geometry.coordinates;
      L.circleMarker([lat, lng], {
        renderer: canvas,
        radius: 6,
        color: "#0a0a0f",
        weight: 1,
        fillColor: EVENT_COLORS[feature.properties.kind],
        fillOpacity: 0.9,
      })
        .bindPopup(
          `<strong>${feature.properties.kind}</strong><br/>${feature.properties.city}`,
        )
        .addTo(layer);
    }
  }, [month]);

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      <TimeSlider month={month} onChange={setMonth} visible={visible} total={total} />
      <MapBadge
        label="Leaflet · time filter"
        onReset={() => {
          setMonth(0);
          const map = mapRef.current;
          const home = homeRef.current;
          if (map && home) restoreLeaflet(map, home);
        }}
      />
    </div>
  );
}
