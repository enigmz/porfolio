"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  cityCollection,
  regionCollection,
  tourRoute,
  IBERIA_CENTER,
} from "@/demos/maps/iberia.geojson";
import { restoreLeaflet, snapshotLeaflet, type LeafletHome } from "@/demos/maps/home-view";
import MapBadge from "@/demos/maps/MapBadge";
import "../layer-control.css";
import { LEAFLET_DARK_CLASS, osmLayer } from "../tiles";

export default function LayerControl() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const homeRef = useRef<LeafletHome | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const osmLight = osmLayer();
    const osmDark = osmLayer();
    el.classList.add(LEAFLET_DARK_CLASS, "layer-control-demo");

    const map = L.map(el, {
      attributionControl: false,
      layers: [osmDark],
      center: IBERIA_CENTER,
      zoom: 6,
    });
    L.control.attribution({ position: "topright" }).addTo(map);

    const citiesLayer = L.geoJSON(cityCollection, {
      pointToLayer: (feature, latlng) =>
        L.circleMarker(latlng, {
          radius: 7,
          fillColor: "#22d3ee",
          color: "#ecfeff",
          weight: 1,
          fillOpacity: 0.9,
        }).bindPopup(feature.properties.name),
    });

    const regionsLayer = L.geoJSON(regionCollection as GeoJSON.GeoJsonObject,
      {
        style: { color: "#86efac", fillColor: "#22c55e", fillOpacity: 0.25, weight: 1 },
        onEachFeature: (feature, layer) => {
          layer.bindPopup(feature.properties.name);
        },
      },
    );

    const routeLayer = L.geoJSON(tourRoute, {
      style: { color: "#fbbf24", weight: 3 },
    }).bindPopup(tourRoute.properties.name);

    citiesLayer.addTo(map);
    regionsLayer.addTo(map);

    const layers = L.control
      .layers(
        { "OSM Dark": osmDark, "OSM Light": osmLight },
        { Cities: citiesLayer, Regions: regionsLayer, Route: routeLayer },
        { collapsed: false, position: "topleft" },
      )
      .addTo(map);

    const panel = layers.getContainer();
    if (panel) {
      const title = document.createElement("p");
      title.className = "portfolio-layers-title";
      title.textContent = "Layers";
      panel.prepend(title);
    }

    map.on("baselayerchange", (event) => {
      el.classList.toggle(LEAFLET_DARK_CLASS, event.name === "OSM Dark");
    });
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
      <MapBadge label="Leaflet · layers" onReset={reset} />
    </div>
  );
}
