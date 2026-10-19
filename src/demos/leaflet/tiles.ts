import L from "leaflet";

/** OpenStreetMap raster tiles — no API key. */
export const OSM_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const OSM_ATTR = "&copy; OpenStreetMap contributors";

export function osmLayer() {
  return L.tileLayer(OSM_URL, { maxZoom: 19, attribution: OSM_ATTR });
}

/** OSM tiles with a CSS invert so the map matches the dark portfolio. */
export const LEAFLET_DARK_CLASS = "leaflet-dark-tiles";
