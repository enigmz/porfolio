import type { Feature, FeatureCollection, Point } from "geojson";

export type LargePointProps = {
  id: number;
  group: number;
};

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const COUNT = 8000;

let cache: FeatureCollection<Point, LargePointProps> | null = null;

/** Deterministic 8k points across Iberia — large enough to show canvas / GPU circles. */
export function largePoints(): FeatureCollection<Point, LargePointProps> {
  if (cache) return cache;
  const rand = mulberry32(42);
  const features: Feature<Point, LargePointProps>[] = [];
  for (let i = 0; i < COUNT; i++) {
    const canaries = rand() < 0.06;
    const lng = canaries ? -18.2 + rand() * 4.8 : -9.4 + rand() * 12.6;
    const lat = canaries ? 27.6 + rand() * 1.8 : 36.1 + rand() * 7.6;
    features.push({
      type: "Feature",
      properties: { id: i, group: i % 3 },
      geometry: { type: "Point", coordinates: [lng, lat] },
    });
  }
  cache = { type: "FeatureCollection", features };
  return cache;
}
