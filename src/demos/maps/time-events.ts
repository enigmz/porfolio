import type { Feature, FeatureCollection, Point } from "geojson";

export const MONTH_LABELS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
] as const;

export type EventKind = "open" | "close" | "visit";

export type TimeEventProps = {
  id: number;
  month: number;
  kind: EventKind;
  city: string;
};

const KINDS: EventKind[] = ["open", "close", "visit"];
const CITIES = ["Madrid", "Barcelona", "Valencia", "Seville", "Bilbao", "Lisbon", "Porto"];

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let cache: FeatureCollection<Point, TimeEventProps> | null = null;

/** ~60 events per month across Iberia, tagged for a time slider. */
export function timeEvents(): FeatureCollection<Point, TimeEventProps> {
  if (cache) return cache;
  const rand = mulberry32(7);
  const features: Feature<Point, TimeEventProps>[] = [];
  let id = 0;
  for (let month = 0; month < 12; month++) {
    const count = 48 + Math.round(rand() * 24);
    for (let i = 0; i < count; i++) {
      features.push({
        type: "Feature",
        properties: {
          id: id++,
          month,
          kind: KINDS[Math.floor(rand() * KINDS.length)] ?? "visit",
          city: CITIES[Math.floor(rand() * CITIES.length)] ?? "Madrid",
        },
        geometry: {
          type: "Point",
          coordinates: [-9.3 + rand() * 12.4, 36.2 + rand() * 7.2],
        },
      });
    }
  }
  cache = { type: "FeatureCollection", features };
  return cache;
}

export function eventsInMonth(month: number) {
  return {
    type: "FeatureCollection" as const,
    features: timeEvents().features.filter((feature) => feature.properties.month === month),
  };
}

export const EVENT_COLORS: Record<EventKind, string> = {
  open: "#22d3ee",
  close: "#f472b6",
  visit: "#fbbf24",
};
