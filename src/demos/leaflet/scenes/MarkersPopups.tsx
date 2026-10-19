"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { cities, IBERIA_CENTER } from "@/demos/maps/iberia.geojson";
import { restoreLeaflet, snapshotLeaflet, type LeafletHome } from "@/demos/maps/home-view";
import MapBadge from "@/demos/maps/MapBadge";
import { LEAFLET_DARK_CLASS, osmLayer } from "../tiles";

export default function MarkersPopups() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const homeRef = useRef<LeafletHome | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    el.classList.add(LEAFLET_DARK_CLASS);
    const map = L.map(el, { attributionControl: false }).setView(IBERIA_CENTER, 6);
    osmLayer().addTo(map);
    L.control.attribution({ position: "topright" }).addTo(map);

    const maxVisitors = Math.max(...cities.map((c) => c.properties.visitors));
    const group = L.featureGroup();

    for (const city of cities) {
      const [lng, lat] = city.geometry.coordinates;
      const radius = 8 + (city.properties.visitors / maxVisitors) * 18;
      const marker = L.circleMarker([lat, lng], {
        radius,
        color: "#fef3c7",
        weight: 1,
        fillColor: "#f59e0b",
        fillOpacity: 0.85,
      }).bindPopup(
        `<div style="min-width:140px">
          <strong>${city.properties.name}</strong><br/>
          ${city.properties.country}<br/>
          <span>${city.properties.visitors.toLocaleString()} visitors</span>
        </div>`,
      );
      marker.addTo(group);
    }

    group.addTo(map);
    map.fitBounds(group.getBounds().pad(0.2));
    mapRef.current = map;
    homeRef.current = snapshotLeaflet(map);

    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  const reset = () => {
    const map = mapRef.current;
    const home = homeRef.current;
    if (map && home) restoreLeaflet(map, home);
  };

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      <MapBadge label="Leaflet · markers" onReset={reset} />
    </div>
  );
}
