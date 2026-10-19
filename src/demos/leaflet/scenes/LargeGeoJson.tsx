"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import DataPanel from "@/demos/maps/DataPanel";
import { restoreLeaflet, snapshotLeaflet, type LeafletHome } from "@/demos/maps/home-view";
import { largePoints } from "@/demos/maps/large-points";
import MapBadge from "@/demos/maps/MapBadge";
import { LEAFLET_DARK_CLASS, osmLayer } from "../tiles";

const FILLS = ["#22d3ee", "#38bdf8", "#a78bfa"];

export default function LargeGeoJson() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const homeRef = useRef<LeafletHome | null>(null);
  const count = largePoints().features.length;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    el.classList.add(LEAFLET_DARK_CLASS);
    const map = L.map(el, { attributionControl: false, preferCanvas: true }).setView([40.2, -3.7], 6);
    osmLayer().addTo(map);
    L.control.attribution({ position: "topright" }).addTo(map);

    const points = largePoints();
    const canvas = L.canvas({ padding: 0.3 });
    for (const feature of points.features) {
      const [lng, lat] = feature.geometry.coordinates;
      L.circleMarker([lat, lng], {
        renderer: canvas,
        radius: 3,
        stroke: false,
        fillColor: FILLS[feature.properties.group] ?? "#22d3ee",
        fillOpacity: 0.55,
      }).addTo(map);
    }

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
      <DataPanel title="Large GeoJSON">
        <p>{count.toLocaleString()} points</p>
        <p className="mt-1 text-xs text-white/50">Leaflet Canvas renderer · preferCanvas</p>
      </DataPanel>
      <MapBadge label="Leaflet · 8k canvas points" onReset={reset} />
    </div>
  );
}
