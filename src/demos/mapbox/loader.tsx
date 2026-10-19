"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import SceneLoader from "@/components/canvas/SceneLoader";

const loading = () => <SceneLoader label="Mapbox" />;

const scenes: Record<string, ComponentType> = {
  "geojson-source": dynamic(() => import("./scenes/GeoJsonSource"), { ssr: false, loading }),
  "fly-to": dynamic(() => import("./scenes/FlyTo"), { ssr: false, loading }),
  heatmap: dynamic(() => import("./scenes/Heatmap"), { ssr: false, loading }),
  choropleth: dynamic(() => import("./scenes/Choropleth"), { ssr: false, loading }),
  clustering: dynamic(() => import("./scenes/Clustering"), { ssr: false, loading }),
  search: dynamic(() => import("./scenes/Search"), { ssr: false, loading }),
  draw: dynamic(() => import("./scenes/Draw"), { ssr: false, loading }),
  "store-locator": dynamic(() => import("./scenes/StoreLocator"), { ssr: false, loading }),
  extrusion: dynamic(() => import("./scenes/Extrusion"), { ssr: false, loading }),
  directions: dynamic(() => import("./scenes/Directions"), { ssr: false, loading }),
  "linked-d3": dynamic(() => import("./scenes/LinkedD3"), { ssr: false, loading }),
  "large-geojson": dynamic(() => import("./scenes/LargeGeoJson"), { ssr: false, loading }),
  "time-filter": dynamic(() => import("./scenes/TimeFilter"), { ssr: false, loading }),
  pmtiles: dynamic(() => import("./scenes/Pmtiles"), { ssr: false, loading }),
};

export default function MapboxDemo({ slug }: { slug: string }) {
  const Scene = scenes[slug];
  if (!Scene) return null;
  return <Scene />;
}
