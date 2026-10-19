import type { Feature, FeatureCollection, Point } from "geojson";
import { cities } from "./iberia.geojson";

export type VenueProps = {
  name: string;
  city: string;
};

/** Scatter venues around each city so clustering has something to do. */
export function venuePoints(spread = 0.18): FeatureCollection<Point, VenueProps> {
  const features: Feature<Point, VenueProps>[] = [];
  for (const city of cities) {
    const [lng, lat] = city.geometry.coordinates;
    const count = Math.max(24, Math.round(city.properties.visitors / 80));
    for (let i = 0; i < count; i++) {
      features.push({
        type: "Feature",
        properties: {
          name: `${city.properties.name} #${i + 1}`,
          city: city.properties.name,
        },
        geometry: {
          type: "Point",
          coordinates: [
            lng + (Math.random() - 0.5) * spread,
            lat + (Math.random() - 0.5) * spread * 0.7,
          ],
        },
      });
    }
  }
  return { type: "FeatureCollection", features };
}
