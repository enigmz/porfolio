"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { iberiaCollection } from "@/demos/maps/iberia.geojson";
import { restoreLeaflet, snapshotLeaflet, type LeafletHome } from "@/demos/maps/home-view";
import MapBadge from "@/demos/maps/MapBadge";
import type { Feature } from "geojson";
import type { MapProps } from "@/demos/maps/iberia.geojson";
import { LEAFLET_DARK_CLASS, osmLayer } from "../tiles";

function styleFeature(feature?: Feature) {
  const kind = (feature?.properties as MapProps | undefined)?.kind;
  if (kind === "region") {
    return { color: "#86efac", weight: 1.5, fillColor: "#22c55e", fillOpacity: 0.28 };
  }
  if (kind === "route") {
    return { color: "#fbbf24", weight: 3, dashArray: "6 6" };
  }
  return { color: "#67e8f9", weight: 1 };
}

export default function GeoJsonLayer() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const homeRef = useRef<LeafletHome | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    el.classList.add(LEAFLET_DARK_CLASS);
    const map = L.map(el, {
      attributionControl: false,
      zoomControl: true,
    }).setView([40.2, -3.7], 6);

    osmLayer().addTo(map);
    L.control.attribution({ position: "topright" }).addTo(map);

    const layer = L.geoJSON(iberiaCollection, {
      style: styleFeature,
      pointToLayer: (_feature, latlng) =>
        L.circleMarker(latlng, {
          radius: 8,
          color: "#ecfeff",
          weight: 1,
          fillColor: "#22d3ee",
          fillOpacity: 0.9,
        }),
      onEachFeature: (feature, featureLayer) => {
        const props = feature.properties as MapProps;
        const html =
          props.kind === "city"
            ? `<strong>${props.name}</strong><br/>${props.country} · ${props.visitors} visits`
            : props.kind === "region"
              ? `<strong>${props.name}</strong><br/>metric ${props.metric}`
              : `<strong>${props.name}</strong>`;
        featureLayer.bindPopup(html);
        featureLayer.on("mouseover", () => {
          if (featureLayer instanceof L.Path) {
            featureLayer.setStyle({ weight: 4, fillOpacity: 0.45 });
            featureLayer.bringToFront();
          }
        });
        featureLayer.on("mouseout", () => {
          if (featureLayer instanceof L.Path) layer.resetStyle(featureLayer);
        });
      },
    }).addTo(map);

    map.fitBounds(layer.getBounds().pad(0.12));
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
      <MapBadge label="Leaflet · GeoJSON" onReset={reset} />
    </div>
  );
}
