"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import SceneLoader from "@/components/canvas/SceneLoader";

const loading = () => <SceneLoader label="Three.js" />;

const scenes: Record<string, ComponentType> = {
  "multiscale-water": dynamic(() => import("./scenes/MultiscaleWater"), { ssr: false, loading }),
  "planet-coaster": dynamic(() => import("./scenes/PlanetCoaster"), { ssr: false, loading }),
  "metal-torus": dynamic(() => import("./scenes/MetalTorus"), { ssr: false, loading }),
  bedroom: dynamic(() => import("./scenes/Bedroom"), { ssr: false, loading }),
  "wave-field": dynamic(() => import("./scenes/WaveField"), { ssr: false, loading }),
  "gltf-viewer": dynamic(() => import("./scenes/GltfViewer"), { ssr: false, loading }),
  "avatar-viewer": dynamic(() => import("./scenes/AvatarViewer"), { ssr: false, loading }),
  "baelo-claudia": dynamic(() => import("./scenes/RuinsSite"), { ssr: false, loading }),
  "material-lab": dynamic(() => import("./scenes/MaterialLab"), { ssr: false, loading }),
  "pick-scene": dynamic(() => import("./scenes/PickScene"), { ssr: false, loading }),
  "bloom-nodes": dynamic(() => import("./scenes/BloomNodes"), { ssr: false, loading }),
};

export default function ThreeDemo({ slug }: { slug: string }) {
  const Scene = scenes[slug];
  if (!Scene) return null;
  return <Scene />;
}
