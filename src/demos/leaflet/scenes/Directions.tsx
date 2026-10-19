"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { IBERIA_CENTER } from "@/demos/maps/iberia.geojson";
import { restoreLeaflet, snapshotLeaflet, type LeafletHome } from "@/demos/maps/home-view";
import MapBadge from "@/demos/maps/MapBadge";
import RoutePanel from "@/demos/maps/RoutePanel";
import { cityLngLat, fetchOsrmRoute, type RouteResult } from "@/demos/maps/routing";
import { LEAFLET_DARK_CLASS, osmLayer } from "../tiles";

export default function Directions() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const homeRef = useRef<LeafletHome | null>(null);
  const lineRef = useRef<L.GeoJSON | null>(null);
  const endsRef = useRef<L.LayerGroup | null>(null);
  const [origin, setOrigin] = useState("Madrid");
  const [dest, setDest] = useState("Barcelona");
  const [result, setResult] = useState<RouteResult | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    el.classList.add(LEAFLET_DARK_CLASS);
    const map = L.map(el, { attributionControl: false }).setView(IBERIA_CENTER, 6);
    osmLayer().addTo(map);
    L.control.attribution({ position: "topright" }).addTo(map);
    mapRef.current = map;
    homeRef.current = snapshotLeaflet(map);
    lineRef.current = L.geoJSON(undefined, {
      style: { color: "#22d3ee", weight: 4, opacity: 0.95 },
    }).addTo(map);
    endsRef.current = L.layerGroup().addTo(map);

    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      lineRef.current = null;
      endsRef.current = null;
    };
  }, []);

  useEffect(() => {
    const from = cityLngLat(origin);
    const to = cityLngLat(dest);
    if (!from || !to || origin === dest) {
      setResult(null);
      setStatus("error");
      setError("Pick two different cities");
      return;
    }

    const ac = new AbortController();
    setStatus("loading");
    setError(null);
    fetchOsrmRoute(from, to, ac.signal)
      .then((route) => {
        setResult(route);
        setStatus("ready");
        const map = mapRef.current;
        const line = lineRef.current;
        const ends = endsRef.current;
        if (!map || !line || !ends) return;
        line.clearLayers();
        line.addData(route.geometry);
        ends.clearLayers();
        L.circleMarker([from[1], from[0]], {
          radius: 8,
          color: "#ecfeff",
          weight: 2,
          fillColor: "#22d3ee",
          fillOpacity: 1,
        })
          .bindPopup(`From · ${origin}`)
          .addTo(ends);
        L.circleMarker([to[1], to[0]], {
          radius: 8,
          color: "#ecfeff",
          weight: 2,
          fillColor: "#fbbf24",
          fillOpacity: 1,
        })
          .bindPopup(`To · ${dest}`)
          .addTo(ends);
        map.fitBounds(line.getBounds(), { paddingTopLeft: [320, 80], paddingBottomRight: [40, 96] });
      })
      .catch((err: unknown) => {
        if (ac.signal.aborted) return;
        setResult(null);
        setStatus("error");
        setError(err instanceof Error ? err.message : "Route failed");
      });

    return () => ac.abort();
  }, [origin, dest]);

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      <RoutePanel
        origin={origin}
        dest={dest}
        onOrigin={setOrigin}
        onDest={setDest}
        result={result}
        status={status}
        error={error}
        engine="OSRM public router · driving"
      />
      <MapBadge
        label="Leaflet · OSRM directions"
        onReset={() => {
          const map = mapRef.current;
          const home = homeRef.current;
          if (map && home) restoreLeaflet(map, home);
        }}
      />
    </div>
  );
}
