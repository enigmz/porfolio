import type { Metadata } from "next";
import LibraryIndex from "@/components/LibraryIndex";
import { libraries } from "@/demos/registry";

export const metadata: Metadata = {
  title: "Three.js demos",
  description: "Interactive Three.js demos running on WebGPU with WebGL2 fallback.",
};

export default function ThreeIndexPage() {
  return <LibraryIndex library={libraries.three} />;
}
