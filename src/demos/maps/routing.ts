import type { LineString } from "geojson";
import { cities } from "./iberia.geojson";

export type LngLat = [number, number];

export type RouteResult = {
  geometry: LineString;
  distanceKm: number;
  durationMin: number;
};

type DirectionsJson = {
  code?: string;
  message?: string;
  routes?: Array<{
    distance: number;
    duration: number;
    geometry?: LineString;
  }>;
};

export const routeCities = cities.map((city) => ({
  name: city.properties.name,
  country: city.properties.country,
  coordinates: city.geometry.coordinates as LngLat,
}));

export function cityLngLat(name: string): LngLat | undefined {
  return routeCities.find((city) => city.name === name)?.coordinates;
}

export function formatDistance(km: number) {
  return km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
}

export function formatDuration(min: number) {
  if (min < 60) return `${Math.round(min)} min`;
  const hours = Math.floor(min / 60);
  const rest = Math.round(min % 60);
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

function parseRoute(json: DirectionsJson): RouteResult {
  const route = json.routes?.[0];
  if (!route?.geometry?.coordinates?.length) {
    throw new Error(json.message || json.code || "No route found");
  }
  return {
    geometry: route.geometry,
    distanceKm: route.distance / 1000,
    durationMin: route.duration / 60,
  };
}

export async function fetchOsrmRoute(
  from: LngLat,
  to: LngLat,
  signal?: AbortSignal,
): Promise<RouteResult> {
  const path = `${from[0]},${from[1]};${to[0]},${to[1]}`;
  const url = `https://router.project-osrm.org/route/v1/driving/${path}?overview=full&geometries=geojson`;
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`OSRM ${response.status}`);
  return parseRoute((await response.json()) as DirectionsJson);
}

export async function fetchMapboxRoute(
  token: string,
  from: LngLat,
  to: LngLat,
  signal?: AbortSignal,
): Promise<RouteResult> {
  const path = `${from[0]},${from[1]};${to[0]},${to[1]}`;
  const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${path}?geometries=geojson&overview=full&access_token=${encodeURIComponent(token)}`;
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Directions ${response.status}`);
  return parseRoute((await response.json()) as DirectionsJson);
}
