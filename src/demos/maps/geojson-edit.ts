export type EditableFeatureCollection = {
  type: "FeatureCollection";
  features: Array<Record<string, unknown> & { type: "Feature"; geometry?: unknown }>;
};

export type DrawFeatureCollection = {
  type: "FeatureCollection";
  features: Array<{
    type: "Feature";
    properties: Record<string, unknown>;
    geometry: { type: string; coordinates: unknown };
  }>;
};

const DRAWABLE_TYPES = new Set([
  "Point",
  "MultiPoint",
  "LineString",
  "MultiLineString",
  "Polygon",
  "MultiPolygon",
]);

export function stripFeatureIds(data: unknown): unknown {
  if (!data || typeof data !== "object") return data;
  const collection = data as { type?: string; features?: unknown };
  if (collection.type !== "FeatureCollection" || !Array.isArray(collection.features)) {
    return data;
  }
  return {
    ...collection,
    features: collection.features.map((feature) => {
      if (!feature || typeof feature !== "object") return feature;
      const { id: _id, ...rest } = feature as Record<string, unknown>;
      return rest;
    }),
  };
}

export function stringifyEditableGeoJson(data: unknown) {
  return JSON.stringify(stripFeatureIds(data), null, 2);
}

export function geoJsonTextEquals(a: unknown, b: unknown) {
  return stringifyEditableGeoJson(a) === stringifyEditableGeoJson(b);
}

export function parseEditableGeoJson(
  text: string,
): { data: EditableFeatureCollection } | { error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { error: "Invalid JSON" };
  }

  if (parsed && typeof parsed === "object" && (parsed as { type?: string }).type === "Feature") {
    parsed = { type: "FeatureCollection", features: [parsed] };
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    (parsed as { type?: string }).type !== "FeatureCollection" ||
    !Array.isArray((parsed as { features?: unknown }).features)
  ) {
    return { error: "Need a FeatureCollection" };
  }

  const features = (parsed as { features: unknown[] }).features;
  for (const feature of features) {
    if (!feature || typeof feature !== "object" || (feature as { type?: string }).type !== "Feature") {
      return { error: "Each item must be a Feature" };
    }
    if (!("geometry" in feature) || !(feature as { geometry?: unknown }).geometry) {
      return { error: "Each feature needs a geometry" };
    }
  }

  return { data: parsed as EditableFeatureCollection };
}

function samePosition(a: unknown, b: unknown) {
  return Array.isArray(a) && Array.isArray(b) && a[0] === b[0] && a[1] === b[1];
}

function closeRing(ring: unknown): unknown {
  if (!Array.isArray(ring) || ring.length < 3) return ring;
  const first = ring[0];
  const last = ring[ring.length - 1];
  return samePosition(first, last) ? ring : [...ring, first];
}

function normalizeGeometry(geometry: unknown): { type: string; coordinates: unknown } | { error: string } {
  if (!geometry || typeof geometry !== "object") return { error: "Each feature needs a geometry" };
  const type = (geometry as { type?: unknown }).type;
  const coordinates = (geometry as { coordinates?: unknown }).coordinates;
  if (typeof type !== "string" || !DRAWABLE_TYPES.has(type)) {
    return { error: `Unsupported geometry type: ${String(type)}` };
  }
  if (coordinates == null) return { error: "Geometry is missing coordinates" };

  if (type === "Polygon" && Array.isArray(coordinates)) {
    return { type, coordinates: coordinates.map(closeRing) };
  }
  if (type === "MultiPolygon" && Array.isArray(coordinates)) {
    return {
      type,
      coordinates: coordinates.map((polygon) => (Array.isArray(polygon) ? polygon.map(closeRing) : polygon)),
    };
  }
  return { type, coordinates };
}

export function toDrawFeatureCollection(
  data: EditableFeatureCollection,
): { data: DrawFeatureCollection } | { error: string } {
  const features: DrawFeatureCollection["features"] = [];
  for (const feature of data.features) {
    const geometry = normalizeGeometry(feature.geometry);
    if ("error" in geometry) return geometry;
    const properties =
      feature.properties && typeof feature.properties === "object" && !Array.isArray(feature.properties)
        ? (feature.properties as Record<string, unknown>)
        : {};
    features.push({ type: "Feature", properties, geometry });
  }
  return { data: { type: "FeatureCollection", features } };
}
