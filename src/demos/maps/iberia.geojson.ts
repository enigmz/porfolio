import type {
  Feature,
  FeatureCollection,
  LineString,
  Point,
  Polygon,
} from "geojson";

export type CityProps = {
  kind: "city";
  name: string;
  country: string;
  visitors: number;
};

export type RegionProps = {
  kind: "region";
  name: string;
  metric: number;
};

export type RouteProps = {
  kind: "route";
  name: string;
};

export type MapProps = CityProps | RegionProps | RouteProps;

export const cities: Feature<Point, CityProps>[] = [
  {
    type: "Feature",
    properties: { kind: "city", name: "Madrid", country: "ES", visitors: 8200 },
    geometry: { type: "Point", coordinates: [-3.7038, 40.4168] },
  },
  {
    type: "Feature",
    properties: { kind: "city", name: "Barcelona", country: "ES", visitors: 6100 },
    geometry: { type: "Point", coordinates: [2.1686, 41.3874] },
  },
  {
    type: "Feature",
    properties: { kind: "city", name: "Valencia", country: "ES", visitors: 2400 },
    geometry: { type: "Point", coordinates: [-0.3763, 39.4699] },
  },
  {
    type: "Feature",
    properties: { kind: "city", name: "Seville", country: "ES", visitors: 1800 },
    geometry: { type: "Point", coordinates: [-5.9845, 37.3891] },
  },
  {
    type: "Feature",
    properties: { kind: "city", name: "Bilbao", country: "ES", visitors: 1100 },
    geometry: { type: "Point", coordinates: [-2.935, 43.263] },
  },
  {
    type: "Feature",
    properties: { kind: "city", name: "Lisbon", country: "PT", visitors: 3500 },
    geometry: { type: "Point", coordinates: [-9.1393, 38.7223] },
  },
  {
    type: "Feature",
    properties: { kind: "city", name: "Porto", country: "PT", visitors: 1600 },
    geometry: { type: "Point", coordinates: [-8.6291, 41.1579] },
  },
];

export const regions: Feature<Polygon, RegionProps>[] = [
  {
    type: "Feature",
    properties: { kind: "region", name: "Central plateau", metric: 74 },
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [-5.4, 39.4],
          [-2.1, 39.4],
          [-2.1, 41.4],
          [-5.4, 41.4],
          [-5.4, 39.4],
        ],
      ],
    },
  },
  {
    type: "Feature",
    properties: { kind: "region", name: "Catalonia coast", metric: 61 },
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [0.6, 40.8],
          [3.2, 40.8],
          [3.2, 42.4],
          [0.6, 42.4],
          [0.6, 40.8],
        ],
      ],
    },
  },
  {
    type: "Feature",
    properties: { kind: "region", name: "Andalusia", metric: 42 },
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [-7.2, 36.6],
          [-3.2, 36.6],
          [-3.2, 38.2],
          [-7.2, 38.2],
          [-7.2, 36.6],
        ],
      ],
    },
  },
];

export const tourRoute: Feature<LineString, RouteProps> = {
  type: "Feature",
  properties: { kind: "route", name: "Iberia tour" },
  geometry: {
    type: "LineString",
    coordinates: [
      [-9.1393, 38.7223],
      [-5.9845, 37.3891],
      [-3.7038, 40.4168],
      [-0.3763, 39.4699],
      [2.1686, 41.3874],
    ],
  },
};

export const iberiaCollection: FeatureCollection<
  Point | Polygon | LineString,
  MapProps
> = {
  type: "FeatureCollection",
  features: [...regions, tourRoute, ...cities],
};

export const cityCollection: FeatureCollection<Point, CityProps> = {
  type: "FeatureCollection",
  features: cities,
};

export const regionCollection: FeatureCollection<Polygon, RegionProps> = {
  type: "FeatureCollection",
  features: regions,
};

export const IBERIA_CENTER: [number, number] = [40.2, -3.7];
export const IBERIA_CENTER_LNG_LAT: [number, number] = [-3.7, 40.2];
