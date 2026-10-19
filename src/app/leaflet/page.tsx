import type { Metadata } from "next";
import LibraryIndex from "@/components/LibraryIndex";
import { libraries } from "@/demos/registry";

export const metadata: Metadata = {
  title: "Leaflet demos",
  description: "Interactive maps with Leaflet, GeoJSON layers and tiled basemaps.",
};

export default function LeafletIndexPage() {
  return <LibraryIndex library={libraries.leaflet} />;
}
