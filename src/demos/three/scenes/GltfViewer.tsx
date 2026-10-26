"use client";

import { gltfViewerSpec } from "@/demos/gltf/spec";
import ModelScene from "./ModelScene";

export default function GltfViewer() {
  return <ModelScene spec={gltfViewerSpec} />;
}
