"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { colorForMetric, spainCcaa } from "@/demos/maps/spain-ccaa";
import ChoroplethLegend from "@/demos/maps/ChoroplethLegend";
import { restoreLeaflet, snapshotLeaflet, type LeafletHome } from "@/demos/maps/home-view";
import MapBadge from "@/demos/maps/MapBadge";
import { LEAFLET_DARK_CLASS, osmLayer } from "../tiles";

export default function Choropleth() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const homeRef = useRef<LeafletHome | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    el.classList.add(LEAFLET_DARK_CLASS);
    const map = L.map(el, { attributionControl: false }).setView([40.2, -3.7], 6);
    osmLayer().addTo(map);
    L.control.attribution({ position: "topright" }).addTo(map);

    const layer = L.geoJSON(spainCcaa as GeoJSON.GeoJsonObject, {
      style: (feature) => {
        const metric = feature?.properties?.metric ?? 20;
        return {
          color: "#0a0a0f",
          weight: 1,
          fillColor: colorForMetric(metric),
          fillOpacity: 0.78,
        };
      },
      onEachFeature: (feature, featureLayer) => {
        const { name, metric, unit } = feature.properties as {
          name: string;
          metric: number;
          unit: string;
        };
        featureLayer.bindPopup(
          `<strong>${name}</strong><br/>${metric} <span style="opacity:.7">${unit}</span>`,
        );
        featureLayer.on("mouseover", () => {
          if (featureLayer instanceof L.Path) {
            featureLayer.setStyle({ weight: 2, color: "#fff", fillOpacity: 0.92 });
            featureLayer.bringToFront();
          }
        });
        featureLayer.on("mouseout", () => {
          if (featureLayer instanceof L.Path) layer.resetStyle(featureLayer);
        });
      },
    }).addTo(map);

    map.fitBounds(layer.getBounds().pad(0.08));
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
      <ChoroplethLegend />
      <MapBadge label="Leaflet · choropleth" onReset={reset} />
    </div>
  );
}
