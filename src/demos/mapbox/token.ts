/** Public Mapbox token. Set NEXT_PUBLIC_MAPBOX_TOKEN in `.env.local`. */
export function getMapboxToken(): string {
  return process.env.NEXT_PUBLIC_MAPBOX_TOKEN?.trim() ?? "";
}
