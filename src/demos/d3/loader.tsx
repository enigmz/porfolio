"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import SceneLoader from "@/components/canvas/SceneLoader";

const loading = () => <SceneLoader label="D3.js" />;

const scenes: Record<string, ComponentType> = {
  "force-graph": dynamic(() => import("./scenes/ForceGraph"), { ssr: false, loading }),
  "streaming-lines": dynamic(() => import("./scenes/StreamingLines"), {
    ssr: false,
    loading,
  }),
};

export default function D3Demo({ slug }: { slug: string }) {
  const Scene = scenes[slug];
  if (!Scene) return null;
  return <Scene />;
}
