"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import { venuePoints } from "@/demos/maps/cluster-points";
import { restoreLeaflet, snapshotLeaflet, type LeafletHome } from "@/demos/maps/home-view";
import MapBadge from "@/demos/maps/MapBadge";
import { LEAFLET_DARK_CLASS, osmLayer } from "../tiles";

export default function Clustering() {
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

    const points = venuePoints();
    const cluster = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 48,
      spiderfyOnMaxZoom: true,
    });

    for (const feature of points.features) {
      const [lng, lat] = feature.geometry.coordinates;
      const marker = L.circleMarker([lat, lng], {
        radius: 7,
        color: "#ecfeff",
        weight: 1,
        fillColor: "#22d3ee",
        fillOpacity: 0.9,
      }).bindPopup(
        `<strong>${feature.properties.name}</strong><br/>${feature.properties.city}`,
      );
      cluster.addLayer(marker);
    }

    map.addLayer(cluster);
    map.fitBounds(cluster.getBounds().pad(0.12));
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
      <MapBadge label="Leaflet · markercluster" onReset={reset} />
    </div>
  );
}
