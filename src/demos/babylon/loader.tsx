"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import SceneLoader from "@/components/canvas/SceneLoader";

const loading = () => <SceneLoader label="Babylon.js" />;

const scenes: Record<string, ComponentType> = {
  "metal-torus": dynamic(() => import("./scenes/MetalTorus"), { ssr: false, loading }),
  "wave-field": dynamic(() => import("./scenes/WaveField"), { ssr: false, loading }),
  "gltf-viewer": dynamic(() => import("./scenes/GltfViewer"), { ssr: false, loading }),
  "avatar-viewer": dynamic(() => import("./scenes/AvatarViewer"), { ssr: false, loading }),
  "baelo-claudia": dynamic(() => import("./scenes/RuinsSite"), { ssr: false, loading }),
  "material-lab": dynamic(() => import("./scenes/MaterialLab"), { ssr: false, loading }),
  "pick-scene": dynamic(() => import("./scenes/PickScene"), { ssr: false, loading }),
  "glow-layer": dynamic(() => import("./scenes/GlowLayerDemo"), { ssr: false, loading }),
};

export default function BabylonDemo({ slug }: { slug: string }) {
  const Scene = scenes[slug];
  if (!Scene) return null;
  return <Scene />;
}
