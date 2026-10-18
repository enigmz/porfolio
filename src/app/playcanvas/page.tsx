import type { Metadata } from "next";
import LibraryIndex from "@/components/LibraryIndex";
import { libraries } from "@/demos/registry";

export const metadata: Metadata = {
  title: "PlayCanvas demos",
  description: "Interactive PlayCanvas demos running on WebGPU with WebGL2 fallback.",
};

export default function PlayCanvasIndexPage() {
  return <LibraryIndex library={libraries.playcanvas} />;
}
