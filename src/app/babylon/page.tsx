import type { Metadata } from "next";
import LibraryIndex from "@/components/LibraryIndex";
import { libraries } from "@/demos/registry";

export const metadata: Metadata = {
  title: "Babylon.js demos",
  description: "Interactive Babylon.js demos running on WebGPU with WebGL2 fallback.",
};

export default function BabylonIndexPage() {
  return <LibraryIndex library={libraries.babylon} />;
}
