"use client";

import { useEffect, useRef } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { iberiaCollection } from "@/demos/maps/iberia.geojson";
import { restoreMapbox, snapshotMapbox, type MapboxHome } from "@/demos/maps/home-view";
import MapBadge from "@/demos/maps/MapBadge";
import MapboxMissingToken from "../MapboxMissingToken";
import { getMapboxToken } from "../token";

export default function GeoJsonSource() {
  const token = getMapboxToken();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const homeRef = useRef<MapboxHome | null>(null);
  const popupRef = useRef<mapboxgl.Popup | null>(null);

  useEffect(() => {
    if (!token) return;
    const el = containerRef.current;
    if (!el) return;

    mapboxgl.accessToken = token;
    const map = new mapboxgl.Map({
      container: el,
      style: "mapbox://styles/mapbox/dark-v11",
      center: [-3.7, 40.2],
      zoom: 5.2,
      attributionControl: false,
    });
    mapRef.current = map;
    homeRef.current = snapshotMapbox(map);
    map.addControl(new mapboxgl.AttributionControl({ compact: true }), "top-right");
    map.addControl(new mapboxgl.NavigationControl({ visualizePitch: true }), "top-left");

    const popup = new mapboxgl.Popup({ closeButton: false, closeOnClick: false });
    popupRef.current = popup;

    map.on("load", () => {
      map.addSource("iberia", {
        type: "geojson",
        data: iberiaCollection,
        generateId: true,
      });

      map.addLayer({
        id: "regions-fill",
        type: "fill",
        source: "iberia",
        filter: ["==", ["get", "kind"], "region"],
        paint: {
          "fill-color": "#38bdf8",
          "fill-opacity": [
            "case",
            ["boolean", ["feature-state", "hover"], false],
            0.45,
            0.22,
          ],
        },
      });
      map.addLayer({
        id: "regions-line",
        type: "line",
        source: "iberia",
        filter: ["==", ["get", "kind"], "region"],
        paint: { "line-color": "#7dd3fc", "line-width": 1.5 },
      });
      map.addLayer({
        id: "route-line",
        type: "line",
        source: "iberia",
        filter: ["==", ["get", "kind"], "route"],
        paint: {
          "line-color": "#fbbf24",
          "line-width": 3,
          "line-dasharray": [2, 1],
        },
      });
      map.addLayer({
        id: "cities-circle",
        type: "circle",
        source: "iberia",
        filter: ["==", ["get", "kind"], "city"],
        paint: {
          "circle-radius": [
            "interpolate",
            ["linear"],
            ["get", "visitors"],
            1000,
            6,
            8200,
            16,
          ],
          "circle-color": "#22d3ee",
          "circle-stroke-color": "#ecfeff",
          "circle-stroke-width": 1.2,
        },
      });

      let hovered: number | string | undefined;
      map.on("mousemove", "regions-fill", (event) => {
        map.getCanvas().style.cursor = "pointer";
        const feature = event.features?.[0];
        if (!feature || feature.id === hovered) return;
        if (feature.id == null) return;
        if (hovered !== undefined) {
          map.setFeatureState({ source: "iberia", id: hovered }, { hover: false });
        }
        hovered = feature.id;
        map.setFeatureState({ source: "iberia", id: hovered }, { hover: true });
      });
      map.on("mouseleave", "regions-fill", () => {
        map.getCanvas().style.cursor = "";
        if (hovered !== undefined) {
          map.setFeatureState({ source: "iberia", id: hovered }, { hover: false });
          hovered = undefined;
        }
      });

      const showPopup = (event: mapboxgl.MapLayerMouseEvent) => {
        const feature = event.features?.[0];
        if (!feature) return;
        const props = feature.properties ?? {};
        const title = String(props.name ?? "");
        const extra =
          props.kind === "city"
            ? `${props.country} · ${props.visitors} visitors`
            : props.kind === "region"
              ? `metric ${props.metric}`
              : "tour route";
        popup.setLngLat(event.lngLat).setHTML(`<strong>${title}</strong><br/>${extra}`).addTo(map);
      };

      map.on("click", "cities-circle", showPopup);
      map.on("click", "regions-fill", showPopup);
      map.on("click", "route-line", showPopup);
      map.on("click", (event) => {
        const hits = map.queryRenderedFeatures(event.point, {
          layers: ["cities-circle", "regions-fill", "route-line"],
        });
        if (!hits.length) popup.remove();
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

  const reset = () => {
    popupRef.current?.remove();
    const map = mapRef.current;
    const home = homeRef.current;
    if (map && home) restoreMapbox(map, home);
  };

  if (!token) return <MapboxMissingToken />;

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      <MapBadge label="Mapbox · GeoJSON layers" dot="bg-sky-400" onReset={reset} />
    </div>
  );
}
