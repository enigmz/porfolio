import type { FeatureCollection, Polygon } from "geojson";
import * as d3 from "d3";

export type RegionProps = {
  name: string;
  metric: number;
  unit: string;
};

/**
 * Simplified CCAA polygons (peninsula + islands) plus a plausible
 * "remote-work index" metric. Same dataset for Leaflet and Mapbox.
 */
export const spainCcaa: FeatureCollection<Polygon, RegionProps> = {
  type: "FeatureCollection",
  features: [
    poly("Galicia", 41, [
      [-9.3, 41.9], [-8.9, 41.8], [-7.6, 41.9], [-6.8, 42.6],
      [-6.8, 43.4], [-7.4, 43.8], [-8.3, 43.7], [-9.3, 43.2], [-9.3, 41.9],
    ]),
    poly("Asturias", 38, [
      [-7.1, 43.1], [-6.0, 43.0], [-4.8, 43.2], [-4.6, 43.6],
      [-5.8, 43.6], [-7.0, 43.6], [-7.1, 43.1],
    ]),
    poly("Cantabria", 44, [
      [-4.8, 42.9], [-3.5, 42.9], [-3.2, 43.5], [-4.4, 43.5], [-4.8, 42.9],
    ]),
    poly("País Vasco", 72, [
      [-3.4, 42.8], [-1.7, 42.6], [-1.7, 43.4], [-3.2, 43.4], [-3.4, 42.8],
    ]),
    poly("Navarra", 58, [
      [-2.4, 42.2], [-1.1, 42.2], [-1.1, 43.3], [-2.2, 43.3], [-2.4, 42.2],
    ]),
    poly("La Rioja", 47, [
      [-3.1, 42.1], [-1.8, 42.1], [-1.8, 42.6], [-3.0, 42.6], [-3.1, 42.1],
    ]),
    poly("Aragón", 36, [
      [-1.8, 40.0], [-0.1, 40.0], [0.8, 41.7], [0.2, 42.9],
      [-0.8, 42.8], [-2.0, 42.6], [-1.8, 40.0],
    ]),
    poly("Cataluña", 69, [
      [0.2, 40.6], [1.0, 40.5], [3.3, 41.6], [3.2, 42.4],
      [0.8, 42.9], [0.2, 41.8], [0.2, 40.6],
    ]),
    poly("C. Valenciana", 54, [
      [-1.5, 38.0], [-0.1, 37.8], [0.5, 38.8], [0.3, 40.5],
      [-0.3, 40.6], [-1.5, 39.6], [-1.5, 38.0],
    ]),
    poly("Murcia", 33, [
      [-2.3, 37.4], [-0.7, 37.4], [-0.7, 38.4], [-1.6, 38.7], [-2.3, 37.4],
    ]),
    poly("Andalucía", 29, [
      [-7.5, 36.2], [-1.8, 36.6], [-1.8, 38.7], [-5.3, 38.7],
      [-7.4, 38.2], [-7.5, 36.2],
    ]),
    poly("Extremadura", 24, [
      [-7.5, 38.1], [-4.9, 38.1], [-4.9, 40.5], [-7.0, 40.5], [-7.5, 38.1],
    ]),
    poly("Castilla-La Mancha", 31, [
      [-5.5, 38.3], [-1.0, 38.3], [-0.9, 40.2], [-3.2, 41.2],
      [-5.4, 40.6], [-5.5, 38.3],
    ]),
    poly("Castilla y León", 34, [
      [-7.1, 40.3], [-2.9, 40.6], [-1.9, 41.6], [-2.0, 42.9],
      [-4.6, 43.2], [-7.0, 42.0], [-7.1, 40.3],
    ]),
    poly("Madrid", 81, [
      [-4.6, 40.1], [-3.3, 40.1], [-3.3, 41.0], [-4.5, 41.0], [-4.6, 40.1],
    ]),
    poly("Islas Baleares", 63, [
      [2.3, 39.1], [3.5, 39.1], [3.5, 40.0], [2.3, 40.0], [2.3, 39.1],
    ]),
    poly("Canarias", 48, [
      [-18.2, 27.6], [-13.4, 27.6], [-13.4, 29.4], [-18.2, 29.4], [-18.2, 27.6],
    ]),
  ],
};

function poly(
  name: string,
  metric: number,
  ring: [number, number][],
): FeatureCollection<Polygon, RegionProps>["features"][number] {
  return {
    type: "Feature",
    properties: { name, metric, unit: "remote-work index" },
    geometry: { type: "Polygon", coordinates: [ring] },
  };
}

export const METRIC_DOMAIN: [number, number] = [20, 85];

export const choroplethColor = d3
  .scaleSequential(d3.interpolateYlGnBu)
  .domain(METRIC_DOMAIN);

export const CHOROPLETH_BREAKS = [20, 35, 50, 65, 80];

export function colorForMetric(value: number): string {
  return choroplethColor(value);
}
