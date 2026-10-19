import { VectorTile } from "@mapbox/vector-tile";
import type { Feature, FeatureCollection } from "geojson";
import { PbfReader } from "pbf";
import { PMTiles, type Header } from "pmtiles";

/** Census ZCTA polygons — public vector PMTiles, range-requested. */
export const PMTILES_URL =
  "https://r2-public.protomaps.com/protomaps-sample-datasets/cb_2018_us_zcta510_500k.pmtiles";

export const PMTILES_ATTR = "US Census ZCTA · PMTiles sample";

const MAX_TILES = 18;

export function lngLatToTile(lng: number, lat: number, z: number) {
  const n = 2 ** z;
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n,
  );
  return { x: clamp(x, 0, n - 1), y: clamp(y, 0, n - 1) };
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function tilesForBounds(
  west: number,
  south: number,
  east: number,
  north: number,
  z: number,
) {
  const nw = lngLatToTile(west, north, z);
  const se = lngLatToTile(east, south, z);
  const tiles: { z: number; x: number; y: number }[] = [];
  for (let x = nw.x; x <= se.x; x++) {
    for (let y = nw.y; y <= se.y; y++) {
      tiles.push({ z, x, y });
    }
  }
  return tiles;
}

export function decodeMvt(data: ArrayBuffer, z: number, x: number, y: number): Feature[] {
  const tile = new VectorTile(new PbfReader(data));
  const features: Feature[] = [];
  for (const name of Object.keys(tile.layers)) {
    const layer = tile.layers[name];
    if (!layer) continue;
    for (let i = 0; i < layer.length; i++) {
      const feature = layer.feature(i).toGeoJSON(x, y, z);
      feature.properties = { ...feature.properties, layer: name };
      features.push(feature);
    }
  }
  return features;
}

export async function loadVisibleFeatures(
  archive: PMTiles,
  header: Header,
  bounds: { west: number; south: number; east: number; north: number },
  zoom: number,
  signal?: AbortSignal,
): Promise<FeatureCollection> {
  const z = Math.max(header.minZoom, Math.min(header.maxZoom, Math.floor(zoom)));
  let tiles = tilesForBounds(bounds.west, bounds.south, bounds.east, bounds.north, z);
  if (tiles.length > MAX_TILES) {
    tiles = tiles.slice(0, MAX_TILES);
  }
  const features: Feature[] = [];
  await Promise.all(
    tiles.map(async (tile) => {
      const response = await archive.getZxy(tile.z, tile.x, tile.y, signal);
      if (!response?.data) return;
      features.push(...decodeMvt(response.data, tile.z, tile.x, tile.y));
    }),
  );
  return { type: "FeatureCollection", features };
}

export function headerSummary(header: Header) {
  return {
    tileType: header.tileType === 1 ? "MVT" : String(header.tileType),
    zoom: `${header.minZoom}–${header.maxZoom}`,
    tiles: header.numAddressedTiles,
    center: [header.centerLon, header.centerLat] as [number, number],
    centerZoom: header.centerZoom,
  };
}
