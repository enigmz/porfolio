"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { restoreLeaflet, snapshotLeaflet, type LeafletHome } from "@/demos/maps/home-view";
import LinkedBars from "@/demos/maps/LinkedBars";
import { colorForMetric, spainCcaa } from "@/demos/maps/spain-ccaa";
import MapBadge from "@/demos/maps/MapBadge";
import { LEAFLET_DARK_CLASS, osmLayer } from "../tiles";

export default function LinkedD3() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const homeRef = useRef<LeafletHome | null>(null);
  const layersRef = useRef<Map<string, L.Path>>(new Map());
  const hadSelection = useRef(false);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    el.classList.add(LEAFLET_DARK_CLASS);
    const map = L.map(el, { attributionControl: false }).setView([40.2, -3.7], 6);
    osmLayer().addTo(map);
    L.control.attribution({ position: "topright" }).addTo(map);

    const group = L.geoJSON(spainCcaa as GeoJSON.GeoJsonObject, {
      style: (feature) => ({
        color: "#0a0a0f",
        weight: 1,
        fillColor: colorForMetric(feature?.properties?.metric ?? 20),
        fillOpacity: 0.78,
      }),
      onEachFeature: (feature, layer) => {
        const name = String(feature.properties?.name ?? "");
        if (layer instanceof L.Path) layersRef.current.set(name, layer);
        layer.on("click", (event) => {
          L.DomEvent.stopPropagation(event);
          setSelected((current) => (current === name ? null : name));
        });
        layer.bindPopup(
          `<strong>${name}</strong><br/>${feature.properties?.metric} remote-work index`,
        );
      },
    }).addTo(map);
    map.fitBounds(group.getBounds().pad(0.08));
    mapRef.current = map;
    homeRef.current = snapshotLeaflet(map);
    map.on("click", () => setSelected(null));

    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      layersRef.current.clear();
      map.remove();
    };
  }, []);

  useEffect(() => {
    for (const [name, layer] of layersRef.current) {
      const active = name === selected;
      layer.setStyle({
        weight: active ? 2 : 1,
        color: active ? "#fff" : "#0a0a0f",
        fillOpacity: active ? 0.95 : selected ? 0.35 : 0.78,
      });
      if (active) {
        layer.bringToFront();
        layer.openPopup();
      }
    }
    if (!selected) {
      mapRef.current?.closePopup();
      if (hadSelection.current) {
        const map = mapRef.current;
        const home = homeRef.current;
        if (map && home) restoreLeaflet(map, home);
      }
      hadSelection.current = false;
      return;
    }
    hadSelection.current = true;
  }, [selected]);

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      <LinkedBars
        selected={selected}
        onSelect={(name) => setSelected((current) => (current === name ? null : name))}
      />
      <MapBadge
        label="Leaflet · map + D3"
        onReset={() => {
          setSelected(null);
          const map = mapRef.current;
          const home = homeRef.current;
          if (map && home) restoreLeaflet(map, home);
        }}
      />
    </div>
  );
}
