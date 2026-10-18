"use client";

import { useEffect, useRef } from "react";
import * as d3 from "d3";

type Node = d3.SimulationNodeDatum & { id: number; group: number };
type Link = d3.SimulationLinkDatum<Node> & { value: number };

const PALETTE = [
  "#6366f1",
  "#22d3ee",
  "#f472b6",
  "#f59e0b",
  "#34d399",
  "#a78bfa",
];

function buildGraph(groups = 6, perGroup = 8) {
  const nodes: Node[] = [];
  const links: Link[] = [];

  for (let g = 0; g < groups; g++) {
    const hub = nodes.length;
    for (let i = 0; i < perGroup; i++) {
      nodes.push({ id: nodes.length, group: g });
    }
    // Connect each node in the group to the group's hub.
    for (let i = hub + 1; i < hub + perGroup; i++) {
      links.push({ source: hub, target: i, value: 1 });
    }
    // Link this hub to the previous hub to tie the clusters together.
    if (g > 0) {
      links.push({ source: hub, target: hub - perGroup, value: 2 });
    }
  }

  return { nodes, links };
}

export default function ForceGraph() {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const svgEl = svgRef.current;
    if (!container || !svgEl) return;

    const { nodes, links } = buildGraph();
    const color = d3.scaleOrdinal<number, string>(
      d3.range(PALETTE.length),
      PALETTE,
    );

    const svg = d3.select(svgEl);

    const link = svg
      .append("g")
      .attr("stroke", "#ffffff")
      .attr("stroke-opacity", 0.18)
      .selectAll<SVGLineElement, Link>("line")
      .data(links)
      .join("line")
      .attr("stroke-width", (d) => Math.sqrt(d.value) * 1.5);

    const node = svg
      .append("g")
      .attr("stroke", "#0a0a0f")
      .attr("stroke-width", 1.5)
      .selectAll<SVGCircleElement, Node>("circle")
      .data(nodes)
      .join("circle")
      .attr("r", 8)
      .attr("fill", (d) => color(d.group))
      .style("cursor", "grab");

    node.append("title").text((d) => `node ${d.id}`);

    const simulation = d3
      .forceSimulation<Node>(nodes)
      .force(
        "link",
        d3
          .forceLink<Node, Link>(links)
          .id((d) => d.id)
          .distance(45)
          .strength(0.3),
      )
      .force("charge", d3.forceManyBody().strength(-120))
      .force("collide", d3.forceCollide(14))
      .force("center", d3.forceCenter(0, 0));

    simulation.on("tick", () => {
      link
        .attr("x1", (d) => (d.source as Node).x ?? 0)
        .attr("y1", (d) => (d.source as Node).y ?? 0)
        .attr("x2", (d) => (d.target as Node).x ?? 0)
        .attr("y2", (d) => (d.target as Node).y ?? 0);

      node.attr("cx", (d) => d.x ?? 0).attr("cy", (d) => d.y ?? 0);
    });

    const drag = d3
      .drag<SVGCircleElement, Node>()
      .on("start", (event, d) => {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        d.fx = d.x;
        d.fy = d.y;
      })
      .on("drag", (event, d) => {
        d.fx = event.x;
        d.fy = event.y;
      })
      .on("end", (event, d) => {
        if (!event.active) simulation.alphaTarget(0);
        d.fx = null;
        d.fy = null;
      });

    node.call(drag);

    const resize = () => {
      const { clientWidth, clientHeight } = container;
      // Centered coordinate system so the graph sits in the middle.
      svg.attr("viewBox", [
        -clientWidth / 2,
        -clientHeight / 2,
        clientWidth,
        clientHeight,
      ]);
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      simulation.stop();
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
