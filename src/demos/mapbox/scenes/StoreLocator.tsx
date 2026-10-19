"use client";

import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { IBERIA_CENTER_LNG_LAT } from "@/demos/maps/iberia.geojson";
import { restoreMapbox, snapshotMapbox, type MapboxHome } from "@/demos/maps/home-view";
import MapBadge from "@/demos/maps/MapBadge";
import StoreList from "@/demos/maps/StoreList";
import { storeById, storeCollection, storePopupHtml } from "@/demos/maps/stores";
import MapboxMissingToken from "../MapboxMissingToken";
import { getMapboxToken } from "../token";

export default function StoreLocator() {
  const token = getMapboxToken();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const popupRef = useRef<mapboxgl.Popup | null>(null);
  const homeRef = useRef<MapboxHome | null>(null);
  const selectedRef = useRef<string | null>(null);
  const hadSelection = useRef(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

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
    map.addControl(new mapboxgl.AttributionControl({ compact: true }), "top-right");
    map.addControl(new mapboxgl.NavigationControl(), "top-right");

    const popup = new mapboxgl.Popup({ closeButton: false, closeOnClick: false, offset: 12 });
    popupRef.current = popup;

    map.on("load", () => {
      homeRef.current = snapshotMapbox(map);
      map.addSource("stores", {
        type: "geojson",
        data: storeCollection,
        promoteId: "id",
      });
      map.addLayer({
        id: "stores-circle",
        type: "circle",
        source: "stores",
        paint: {
          "circle-radius": ["case", ["boolean", ["feature-state", "selected"], false], 11, 7],
          "circle-color": ["case", ["boolean", ["feature-state", "selected"], false], "#fbbf24", "#22d3ee"],
          "circle-stroke-width": 2,
          "circle-stroke-color": "#ecfeff",
        },
      });

      map.on("click", "stores-circle", (event) => {
        const id = event.features?.[0]?.properties?.id as string | undefined;
        if (!id) return;
        setSelectedId((current) => (current === id ? null : id));
      });
      map.on("click", (event) => {
        const hits = map.queryRenderedFeatures(event.point, { layers: ["stores-circle"] });
        if (!hits.length) setSelectedId(null);
      });
      map.on("mouseenter", "stores-circle", () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", "stores-circle", () => {
        map.getCanvas().style.cursor = "";
      });
    });

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      popup.remove();
      popupRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, [token]);

  useEffect(() => {
    const map = mapRef.current;
    const popup = popupRef.current;
    if (!map?.getSource("stores")) return;

    if (selectedRef.current && selectedRef.current !== selectedId) {
      map.setFeatureState({ source: "stores", id: selectedRef.current }, { selected: false });
    }
    selectedRef.current = selectedId;

    if (!selectedId) {
      popup?.remove();
      if (hadSelection.current) {
        const home = homeRef.current;
        if (home) restoreMapbox(map, home);
      }
      hadSelection.current = false;
      return;
    }

    hadSelection.current = true;
    map.setFeatureState({ source: "stores", id: selectedId }, { selected: true });
    const store = storeById(selectedId);
    if (store && popup) {
      popup
        .setLngLat(store.geometry.coordinates as [number, number])
        .setHTML(storePopupHtml(store.properties))
        .addTo(map);
    }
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
    map.flyTo({
      center: store.geometry.coordinates as [number, number],
      zoom: 13.5,
      padding: { top: 80, left: 320, right: 40, bottom: 96 },
      essential: true,
      duration: 1400,
    });
  };

  const reset = () => {
    setSelectedId(null);
    const map = mapRef.current;
    const home = homeRef.current;
    if (map && home) restoreMapbox(map, home);
  };

  if (!token) return <MapboxMissingToken />;

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      <StoreList selectedId={selectedId} onSelect={selectFromList} />
      <MapBadge label="Mapbox · store locator" dot="bg-sky-400" onReset={reset} />
    </div>
  );
}
