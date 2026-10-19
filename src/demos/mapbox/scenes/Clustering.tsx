"use client";

import { useEffect, useRef } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { venuePoints } from "@/demos/maps/cluster-points";
import { restoreMapbox, snapshotMapbox, type MapboxHome } from "@/demos/maps/home-view";
import MapBadge from "@/demos/maps/MapBadge";
import MapboxMissingToken from "../MapboxMissingToken";
import { getMapboxToken } from "../token";

export default function Clustering() {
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
      zoom: 5.4,
      attributionControl: false,
    });
    mapRef.current = map;
    homeRef.current = snapshotMapbox(map);
    map.addControl(new mapboxgl.AttributionControl({ compact: true }), "top-right");
    map.addControl(new mapboxgl.NavigationControl(), "top-left");

    const popup = new mapboxgl.Popup({ closeButton: false, closeOnClick: true });
    popupRef.current = popup;
    const data = venuePoints();

    map.on("load", () => {
      map.addSource("venues", {
        type: "geojson",
        data,
        cluster: true,
        clusterMaxZoom: 14,
        clusterRadius: 50,
      });

      map.addLayer({
        id: "clusters",
        type: "circle",
        source: "venues",
        filter: ["has", "point_count"],
        paint: {
          "circle-color": [
            "step",
            ["get", "point_count"],
            "#22d3ee",
            20,
            "#38bdf8",
            50,
            "#6366f1",
          ],
          "circle-radius": ["step", ["get", "point_count"], 16, 20, 22, 50, 28],
          "circle-stroke-width": 2,
          "circle-stroke-color": "#0a0a0f",
        },
      });

      map.addLayer({
        id: "cluster-count",
        type: "symbol",
        source: "venues",
        filter: ["has", "point_count"],
        layout: {
          "text-field": ["get", "point_count_abbreviated"],
          "text-font": ["DIN Offc Pro Medium", "Arial Unicode MS Bold"],
          "text-size": 12,
        },
        paint: { "text-color": "#0a0a0f" },
      });

      map.addLayer({
        id: "unclustered",
        type: "circle",
        source: "venues",
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": "#22d3ee",
          "circle-radius": 6,
          "circle-stroke-width": 1,
          "circle-stroke-color": "#ecfeff",
        },
      });

      map.on("click", "clusters", (event) => {
        const feature = event.features?.[0];
        if (!feature || feature.geometry.type !== "Point") return;
        const clusterId = feature.properties?.cluster_id as number | undefined;
        const source = map.getSource("venues") as mapboxgl.GeoJSONSource;
        if (clusterId == null) return;
        const geometry = feature.geometry;
        source.getClusterExpansionZoom(clusterId, (err, zoom) => {
          if (err || zoom == null || geometry.type !== "Point") return;
          map.easeTo({ center: geometry.coordinates as [number, number], zoom });
        });
      });

      map.on("click", "unclustered", (event) => {
        const feature = event.features?.[0];
        if (!feature) return;
        popup
          .setLngLat(event.lngLat)
          .setHTML(
            `<strong>${feature.properties?.name}</strong><br/>${feature.properties?.city}`,
          )
          .addTo(map);
      });

      map.on("mouseenter", "clusters", () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", "clusters", () => {
        map.getCanvas().style.cursor = "";
      });
      map.on("mouseenter", "unclustered", () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", "unclustered", () => {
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
      <MapBadge label="Mapbox · native clusters" dot="bg-sky-400" onReset={reset} />
    </div>
  );
}
