import type { Metadata } from "next";
import LibraryIndex from "@/components/LibraryIndex";
import { libraries } from "@/demos/registry";

export const metadata: Metadata = {
  title: "Mapbox demos",
  description: "Vector maps and GeoJSON layers built with Mapbox GL JS.",
};

export default function MapboxIndexPage() {
  return <LibraryIndex library={libraries.mapbox} />;
}
