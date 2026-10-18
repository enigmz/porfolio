"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import SceneLoader from "@/components/canvas/SceneLoader";

const loading = () => <SceneLoader label="PlayCanvas" />;

const scenes: Record<string, ComponentType> = {
  "metal-torus": dynamic(() => import("./scenes/MetalTorus"), { ssr: false, loading }),
  "wave-field": dynamic(() => import("./scenes/WaveField"), { ssr: false, loading }),
};

export default function PlayCanvasDemo({ slug }: { slug: string }) {
  const Scene = scenes[slug];
  if (!Scene) return null;
  return <Scene />;
}
