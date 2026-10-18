import type { Metadata } from "next";
import LibraryIndex from "@/components/LibraryIndex";
import { libraries } from "@/demos/registry";

export const metadata: Metadata = {
  title: "D3.js demos",
  description: "Interactive data-driven SVG visualizations built with D3.js.",
};

export default function D3IndexPage() {
  return <LibraryIndex library={libraries.d3} />;
}
