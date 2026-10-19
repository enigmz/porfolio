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
  "bar-chart": dynamic(() => import("./scenes/BarChart"), { ssr: false, loading }),
  "donut-chart": dynamic(() => import("./scenes/DonutChart"), { ssr: false, loading }),
  "area-chart": dynamic(() => import("./scenes/AreaChart"), { ssr: false, loading }),
  "scatter-plot": dynamic(() => import("./scenes/ScatterPlot"), { ssr: false, loading }),
  "multi-line": dynamic(() => import("./scenes/MultiLine"), { ssr: false, loading }),
  "calendar-heatmap": dynamic(() => import("./scenes/CalendarHeatmap"), {
    ssr: false,
    loading,
  }),
  sankey: dynamic(() => import("./scenes/Sankey"), { ssr: false, loading }),
  "choropleth-map": dynamic(() => import("./scenes/ChoroplethMap"), {
    ssr: false,
    loading,
  }),
  "stacked-bar": dynamic(() => import("./scenes/StackedBar"), { ssr: false, loading }),
  treemap: dynamic(() => import("./scenes/Treemap"), { ssr: false, loading }),
  "focus-context": dynamic(() => import("./scenes/FocusContext"), { ssr: false, loading }),
  "histogram-box": dynamic(() => import("./scenes/HistogramBox"), { ssr: false, loading }),
  "linked-views": dynamic(() => import("./scenes/LinkedViews"), { ssr: false, loading }),
  sunburst: dynamic(() => import("./scenes/Sunburst"), { ssr: false, loading }),
  hexbin: dynamic(() => import("./scenes/Hexbin"), { ssr: false, loading }),
  "canvas-scatter": dynamic(() => import("./scenes/CanvasScatter"), {
    ssr: false,
    loading,
  }),
  gantt: dynamic(() => import("./scenes/Gantt"), { ssr: false, loading }),
  waterfall: dynamic(() => import("./scenes/Waterfall"), { ssr: false, loading }),
  funnel: dynamic(() => import("./scenes/Funnel"), { ssr: false, loading }),
  "parallel-coordinates": dynamic(() => import("./scenes/ParallelCoordinates"), {
    ssr: false,
    loading,
  }),
};

export default function D3Demo({ slug }: { slug: string }) {
  const Scene = scenes[slug];
  if (!Scene) return null;
  return <Scene />;
}
