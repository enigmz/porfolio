"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import { Geocoder, geocoders } from "leaflet-control-geocoder";
import "leaflet/dist/leaflet.css";
import "leaflet-control-geocoder/dist/Control.Geocoder.css";
import { cities, IBERIA_CENTER } from "@/demos/maps/iberia.geojson";
import { restoreLeaflet, snapshotLeaflet, type LeafletHome } from "@/demos/maps/home-view";
import MapBadge from "@/demos/maps/MapBadge";
import "../search-control.css";
import { LEAFLET_DARK_CLASS, osmLayer } from "../tiles";

function cityResult(name: string, country: string, lng: number, lat: number) {
  const center = L.latLng(lat, lng);
  return {
    name: `${name} · ${country === "ES" ? "Spain" : "Portugal"}`,
    center,
    bbox: L.latLngBounds(center, center),
    properties: { city: name },
  };
}

class IberiaGeocoder {
  private nominatim = new geocoders.Nominatim({
    geocodingQueryParams: {
      countrycodes: "es,pt",
      limit: 5,
    },
  });

  geocode(query: string) {
    return this.nominatim.geocode(query);
  }

  suggest(query: string) {
    const needle = query.replace(/\u200b/g, "").trim().toLowerCase();
    const matches = needle
      ? cities.filter((city) => city.properties.name.toLowerCase().includes(needle))
      : cities;
    return Promise.resolve(
      matches.map((city) => {
        const [lng, lat] = city.geometry.coordinates;
        return cityResult(city.properties.name, city.properties.country, lng, lat);
      }),
    );
  }
}

export default function Search() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const homeRef = useRef<LeafletHome | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    el.classList.add(LEAFLET_DARK_CLASS, "search-demo");
    const map = L.map(el, { attributionControl: false }).setView(IBERIA_CENTER, 6);
    osmLayer().addTo(map);
    L.control.attribution({ position: "topright" }).addTo(map);

    const cityMarkers = new Map<string, L.CircleMarker>();
    for (const city of cities) {
      const [lng, lat] = city.geometry.coordinates;
      const marker = L.circleMarker([lat, lng], {
        radius: 7,
        color: "#ecfeff",
        weight: 1,
        fillColor: "#22d3ee",
        fillOpacity: 0.9,
      })
        .bindPopup(`<strong>${city.properties.name}</strong>`)
        .addTo(map);
      cityMarkers.set(city.properties.name.toLowerCase(), marker);
    }

    const geocoder = new Geocoder({
      collapsed: false,
      position: "topleft",
      placeholder: "Search Iberia…",
      errorMessage: "No results",
      defaultMarkGeocode: false,
      suggestMinLength: 0,
      suggestTimeout: 80,
      queryMinLength: 1,
      showUniqueResult: false,
      geocoder: new IberiaGeocoder(),
    });
    geocoder
      .on("markgeocode", (event: { geocode?: { center?: L.LatLng; properties?: { city?: string } } }) => {
        const cityName = event.geocode?.properties?.city?.toLowerCase();
        const existing = cityName ? cityMarkers.get(cityName) : undefined;
        const center = existing?.getLatLng() ?? event.geocode?.center;
        if (!center) return;
        map.closePopup();
        map.flyTo(center, 12, { duration: 0.8 });
        existing?.openPopup();
      })
      .addTo(map);

    const input = geocoder.getContainer()?.querySelector<HTMLInputElement>("input");
    if (input) {
      input.autocomplete = "off";
      input.spellcheck = false;
      input.setAttribute("aria-label", "Search Iberia");
    }
    const openSuggestions = (event?: Event) => {
      if (!input) return;
      event?.stopPropagation();
      const current = input.value;
      input.value = `${current}\u200b`;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.value = current;
    };
    input?.addEventListener("focus", openSuggestions);
    input?.addEventListener("click", openSuggestions);
    input?.blur();

    mapRef.current = map;
    homeRef.current = snapshotLeaflet(map);

    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);
    return () => {
      input?.removeEventListener("focus", openSuggestions);
      input?.removeEventListener("click", openSuggestions);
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
      <MapBadge label="Leaflet · Nominatim search" onReset={reset} />
    </div>
  );
}
