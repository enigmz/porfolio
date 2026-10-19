"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet-draw";
import "leaflet-draw/dist/leaflet.draw.css";
import "../leaflet-draw-icons.css";
import { IBERIA_CENTER } from "@/demos/maps/iberia.geojson";
import { enhanceControlLabels } from "@/demos/maps/control-flyout";
import "@/demos/maps/control-flyout.css";
import GeoJsonPreview from "@/demos/maps/GeoJsonPreview";
import {
  geoJsonTextEquals,
  toDrawFeatureCollection,
  type EditableFeatureCollection,
} from "@/demos/maps/geojson-edit";
import { restoreLeaflet, snapshotLeaflet, type LeafletHome } from "@/demos/maps/home-view";
import MapBadge from "@/demos/maps/MapBadge";
import { LEAFLET_DARK_CLASS, osmLayer } from "../tiles";

const EMPTY = { type: "FeatureCollection", features: [] };

export default function Draw() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const homeRef = useRef<LeafletHome | null>(null);
  const drawnRef = useRef<L.FeatureGroup | null>(null);
  const markerIconRef = useRef<L.DivIcon | null>(null);
  const [geojson, setGeojson] = useState<unknown>(EMPTY);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    el.classList.add(LEAFLET_DARK_CLASS, "map-draw-flyouts");
    const map = L.map(el, { attributionControl: false }).setView(IBERIA_CENTER, 6);
    osmLayer().addTo(map);
    L.control.attribution({ position: "topright" }).addTo(map);

    const drawn = new L.FeatureGroup();
    map.addLayer(drawn);
    drawnRef.current = drawn;

    const markerIcon = L.divIcon({
      className: "",
      html: '<span style="display:block;width:14px;height:14px;border-radius:999px;background:#22d3ee;border:2px solid #ecfeff"></span>',
      iconSize: [14, 14],
      iconAnchor: [7, 7],
    });
    markerIconRef.current = markerIcon;

    const sync = () => {
      setGeojson(drawn.toGeoJSON());
    };

    const enableEditButtons = () => {
      const hasLayers = drawn.getLayers().length > 0;
      el.querySelectorAll(".leaflet-draw-edit-edit, .leaflet-draw-edit-remove").forEach((button) => {
        button.classList.toggle("leaflet-disabled", !hasLayers);
      });
    };

    map.addControl(
      new L.Control.Draw({
        position: "topleft",
        draw: {
          polygon: {},
          polyline: {},
          rectangle: {},
          marker: { icon: markerIcon },
          circle: false,
          circlemarker: false,
        },
        edit: { featureGroup: drawn },
      }),
    );

    map.on(L.Draw.Event.CREATED, (event) => {
      const { layer } = event as L.DrawEvents.Created;
      drawn.addLayer(layer);
      sync();
      enableEditButtons();
    });
    map.on(L.Draw.Event.EDITED, sync);
    map.on(L.Draw.Event.DELETED, () => {
      sync();
      enableEditButtons();
    });

    const onDeleteClick = (event: Event) => {
      const hit = (event.target as Element | null)?.closest?.(".leaflet-draw-edit-remove");
      if (!hit || hit.classList.contains("leaflet-disabled")) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      drawn.clearLayers();
      sync();
      enableEditButtons();
    };
    el.addEventListener("click", onDeleteClick, true);
    mapRef.current = map;
    homeRef.current = snapshotLeaflet(map);
    enhanceControlLabels(el);

    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);
    return () => {
      el.removeEventListener("click", onDeleteClick, true);
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      drawnRef.current = null;
      markerIconRef.current = null;
    };
  }, []);

  const applyGeoJson = (next: EditableFeatureCollection) => {
    const drawn = drawnRef.current;
    const icon = markerIconRef.current;
    if (!drawn) return "Map is not ready";
    const prepared = toDrawFeatureCollection(next);
    if ("error" in prepared) return prepared.error;
    if (geoJsonTextEquals(prepared.data, drawn.toGeoJSON())) return;

    drawn.clearLayers();
    const geo = L.geoJSON(prepared.data as GeoJSON.GeoJsonObject, {
      pointToLayer: (_feature, latlng) => L.marker(latlng, { icon: icon ?? undefined }),
      style: { color: "#3388ff", weight: 4, opacity: 0.5, fillOpacity: 0.2 },
    });
    const addFlat = (layer: L.Layer) => {
      if (layer instanceof L.LayerGroup) {
        for (const child of layer.getLayers()) addFlat(child);
        return;
      }
      drawn.addLayer(layer);
    };
    addFlat(geo);
    setGeojson(drawn.toGeoJSON());
    const root = containerRef.current;
    const hasLayers = drawn.getLayers().length > 0;
    root?.querySelectorAll(".leaflet-draw-edit-edit, .leaflet-draw-edit-remove").forEach((button) => {
      button.classList.toggle("leaflet-disabled", !hasLayers);
    });
  };

  const reset = () => {
    const map = mapRef.current;
    const home = homeRef.current;
    if (map && home) restoreLeaflet(map, home);
  };

  return (
    <div className="flex h-full min-h-0 w-full">
      <div className="relative min-h-0 min-w-0 flex-1">
        <div ref={containerRef} className="h-full w-full" />
        <MapBadge label="Leaflet · draw → GeoJSON" onReset={reset} />
      </div>
      <GeoJsonPreview data={geojson} onChange={applyGeoJson} />
    </div>
  );
}
