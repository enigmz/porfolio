"use client";

import { useEffect, useRef } from "react";
import * as d3 from "d3";
import {
  sankey,
  sankeyLinkHorizontal,
  type SankeyGraph,
  type SankeyNode,
  type SankeyLink,
} from "d3-sankey";

type NodeExtra = { name: string };
type LinkExtra = Record<never, never>;
type SNode = SankeyNode<NodeExtra, LinkExtra>;
type SLink = SankeyLink<NodeExtra, LinkExtra>;

const NODE_NAMES = [
  "Direct",
  "Search",
  "Social",
  "Landing",
  "Blog",
  "Signup",
  "Bounce",
  "Purchase",
  "Churn",
];

const RAW_LINKS: [string, string, number][] = [
  ["Direct", "Landing", 20],
  ["Search", "Landing", 30],
  ["Search", "Blog", 15],
  ["Social", "Blog", 18],
  ["Social", "Landing", 8],
  ["Landing", "Signup", 34],
  ["Landing", "Bounce", 24],
  ["Blog", "Signup", 14],
  ["Blog", "Bounce", 19],
  ["Signup", "Purchase", 30],
  ["Signup", "Churn", 18],
];

const PALETTE = [
  "#6366f1",
  "#22d3ee",
  "#f472b6",
  "#f59e0b",
  "#34d399",
  "#a78bfa",
  "#fb7185",
  "#38bdf8",
  "#facc15",
];

export default function Sankey() {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const svgEl = svgRef.current;
    if (!container || !svgEl) return;

    const color = d3.scaleOrdinal<string, string>(NODE_NAMES, PALETTE);
    const index = new Map(NODE_NAMES.map((n, i) => [n, i]));

    const svg = d3.select(svgEl);
    const linksG = svg.append("g").attr("fill", "none");
    const nodesG = svg.append("g");
    const labelsG = svg.append("g");

    const draw = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      svg.attr("viewBox", [0, 0, width, height]);

      const layout = sankey<NodeExtra, LinkExtra>()
        .nodeWidth(14)
        .nodePadding(16)
        .extent([
          [12, 16],
          [width - 12, height - 16],
        ]);

      const graph: SankeyGraph<NodeExtra, LinkExtra> = layout({
        nodes: NODE_NAMES.map((name) => ({ name })),
        links: RAW_LINKS.map(([s, t, value]) => ({
          source: index.get(s)!,
          target: index.get(t)!,
          value,
        })),
      });

      linksG
        .selectAll<SVGPathElement, SLink>("path")
        .data(graph.links)
        .join("path")
        .attr("d", sankeyLinkHorizontal())
        .attr("stroke", (d) => color((d.source as SNode).name))
        .attr("stroke-opacity", 0.35)
        .attr("stroke-width", (d) => Math.max(1, d.width ?? 1));

      nodesG
        .selectAll<SVGRectElement, SNode>("rect")
        .data(graph.nodes)
        .join("rect")
        .attr("x", (d) => d.x0 ?? 0)
        .attr("y", (d) => d.y0 ?? 0)
        .attr("width", (d) => (d.x1 ?? 0) - (d.x0 ?? 0))
        .attr("height", (d) => Math.max(1, (d.y1 ?? 0) - (d.y0 ?? 0)))
        .attr("rx", 2)
        .attr("fill", (d) => color(d.name));

      labelsG
        .selectAll<SVGTextElement, SNode>("text")
        .data(graph.nodes)
        .join("text")
        .attr("x", (d) => ((d.x0 ?? 0) < width / 2 ? (d.x1 ?? 0) + 6 : (d.x0 ?? 0) - 6))
        .attr("y", (d) => ((d.y0 ?? 0) + (d.y1 ?? 0)) / 2)
        .attr("dy", "0.35em")
        .attr("text-anchor", (d) => ((d.x0 ?? 0) < width / 2 ? "start" : "end"))
        .attr("fill", "rgba(255,255,255,0.8)")
        .attr("font-size", 11)
        .text((d) => d.name);
    };

    draw();
    const resizeObserver = new ResizeObserver(draw);
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      svg.selectAll("*").remove();
    };
  }, []);

  return (
    <div ref={containerRef} className="relative h-full w-full bg-[#0a0a0f]">
      <svg ref={svgRef} className="block h-full w-full" />
      <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
        <span className="inline-block h-2 w-2 rounded-full bg-orange-400" />
        D3.js · SVG
      </div>
    </div>
  );
}
