"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { IBERIA_CENTER } from "@/demos/maps/iberia.geojson";
import { restoreLeaflet, snapshotLeaflet, type LeafletHome } from "@/demos/maps/home-view";
import MapBadge from "@/demos/maps/MapBadge";
import StoreList from "@/demos/maps/StoreList";
import { storeById, storePopupHtml, stores } from "@/demos/maps/stores";
import { LEAFLET_DARK_CLASS, osmLayer } from "../tiles";

const IDLE = { radius: 8, color: "#ecfeff", fillColor: "#22d3ee", fillOpacity: 0.9, weight: 1 };
const ACTIVE = { radius: 12, color: "#fef3c7", fillColor: "#fbbf24", fillOpacity: 1, weight: 2 };

export default function StoreLocator() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const homeRef = useRef<LeafletHome | null>(null);
  const markersRef = useRef<Map<string, L.CircleMarker>>(new Map());
  const hadSelection = useRef(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    el.classList.add(LEAFLET_DARK_CLASS);
    const map = L.map(el, { attributionControl: false }).setView(IBERIA_CENTER, 6);
    osmLayer().addTo(map);
    L.control.attribution({ position: "topright" }).addTo(map);
    mapRef.current = map;

    const group = L.featureGroup();
    for (const store of stores) {
      const [lng, lat] = store.geometry.coordinates;
      const marker = L.circleMarker([lat, lng], IDLE)
        .bindPopup(storePopupHtml(store.properties))
        .on("click", (event) => {
          L.DomEvent.stopPropagation(event);
          setSelectedId((current) => (current === store.id ? null : store.id));
        });
      markersRef.current.set(store.id, marker);
      marker.addTo(group);
    }
    group.addTo(map);
    map.fitBounds(group.getBounds().pad(0.18));
    homeRef.current = snapshotLeaflet(map);
    map.on("click", () => setSelectedId(null));

    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      markersRef.current.clear();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    for (const [id, marker] of markersRef.current) {
      marker.setStyle(id === selectedId ? ACTIVE : IDLE);
      if (id === selectedId) marker.openPopup();
    }
    if (!selectedId) {
      map?.closePopup();
      if (hadSelection.current) {
        const home = homeRef.current;
        if (map && home) restoreLeaflet(map, home);
      }
      hadSelection.current = false;
      return;
    }
    hadSelection.current = true;
  }, [selectedId]);

  const selectFromList = (id: string) => {
    if (id === selectedId) {
      setSelectedId(null);
      return;
    }
    setSelectedId(id);
    const store = storeById(id);
    const map = mapRef.current;
    if (!store || !map) return;
    const [lng, lat] = store.geometry.coordinates;
    const target = L.latLng(lat, lng);
    map.flyToBounds(L.latLngBounds([target, target]), {
      maxZoom: 14,
      paddingTopLeft: [320, 80],
      paddingBottomRight: [40, 96],
      duration: 0.85,
    });
  };

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      <StoreList selectedId={selectedId} onSelect={selectFromList} />
      <MapBadge
        label="Leaflet · store locator"
        onReset={() => {
          setSelectedId(null);
          const map = mapRef.current;
          const home = homeRef.current;
          if (map && home) restoreLeaflet(map, home);
        }}
      />
    </div>
  );
}
