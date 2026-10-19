"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { PMTiles } from "pmtiles";
import "leaflet/dist/leaflet.css";
import DataPanel from "@/demos/maps/DataPanel";
import { restoreLeaflet, snapshotLeaflet, type LeafletHome } from "@/demos/maps/home-view";
import MapBadge from "@/demos/maps/MapBadge";
import {
  headerSummary,
  loadVisibleFeatures,
  PMTILES_ATTR,
  PMTILES_URL,
} from "@/demos/maps/pmtiles-source";
import { LEAFLET_DARK_CLASS, osmLayer } from "../tiles";

export default function Pmtiles() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const homeRef = useRef<LeafletHome | null>(null);
  const [info, setInfo] = useState("Loading archive…");
  const [count, setCount] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    el.classList.add(LEAFLET_DARK_CLASS);
    const map = L.map(el, { attributionControl: false }).setView([39.8, -98.6], 4);
    mapRef.current = map;
    osmLayer().addTo(map);
    L.control.attribution({ position: "topright" }).addTo(map);
    const overlay = L.geoJSON(undefined, {
      style: {
        color: "#67e8f9",
        weight: 0.6,
        fillColor: "#22d3ee",
        fillOpacity: 0.28,
      },
      onEachFeature: (feature, layer) => {
        const zcta = feature.properties?.ZCTA5CE10 ?? feature.properties?.GEOID10 ?? "ZCTA";
        layer.bindPopup(`<strong>${zcta}</strong><br/>${PMTILES_ATTR}`);
      },
    }).addTo(map);

    const archive = new PMTiles(PMTILES_URL);
    let cancelled = false;
    let controller: AbortController | null = null;

    const refresh = async () => {
      controller?.abort();
      controller = new AbortController();
      const bounds = map.getBounds();
      try {
        const header = await archive.getHeader();
        if (cancelled) return;
        const summary = headerSummary(header);
        const data = await loadVisibleFeatures(
          archive,
          header,
          {
            west: bounds.getWest(),
            south: bounds.getSouth(),
            east: bounds.getEast(),
            north: bounds.getNorth(),
          },
          map.getZoom(),
          controller.signal,
        );
        if (cancelled) return;
        overlay.clearLayers();
        overlay.addData(data);
        setCount(data.features.length);
        setInfo(`${summary.tileType} · z${summary.zoom} · ${summary.tiles.toLocaleString()} tiles`);
      } catch (error) {
        if (controller.signal.aborted || cancelled) return;
        setInfo(error instanceof Error ? error.message : "PMTiles failed");
      }
    };

    archive.getHeader().then((header) => {
      if (cancelled) return;
      map.setView([header.centerLat, header.centerLon], Math.max(header.centerZoom, 4));
      homeRef.current = snapshotLeaflet(map);
      void refresh();
    });
    map.on("moveend", () => void refresh());

    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);
    return () => {
      cancelled = true;
      controller?.abort();
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      <DataPanel title="PMTiles">
        <p>{info}</p>
        <p className="mt-1 text-xs text-white/50">{count.toLocaleString()} features in view</p>
        <p className="mt-1 text-xs text-white/40">HTTP range requests · US ZCTA</p>
      </DataPanel>
      <MapBadge
        label="Leaflet · PMTiles"
        onReset={() => {
          const map = mapRef.current;
          const home = homeRef.current;
          if (map && home) restoreLeaflet(map, home);
        }}
      />
    </div>
  );
}
