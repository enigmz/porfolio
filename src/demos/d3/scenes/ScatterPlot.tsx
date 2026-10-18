"use client";

import { useEffect, useRef } from "react";
import * as d3 from "d3";

type Point = { x: number; y: number; color: string; r: number };

const MARGIN = { top: 20, right: 20, bottom: 28, left: 36 };
const CLUSTERS = [
  { name: "cluster α", cx: 28, cy: 32, color: "#6366f1" },
  { name: "cluster β", cx: 68, cy: 58, color: "#22d3ee" },
  { name: "cluster γ", cx: 44, cy: 78, color: "#f472b6" },
];

export default function ScatterPlot() {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const svgEl = svgRef.current;
    if (!container || !svgEl) return;

    const data: Point[] = [];
    for (const cluster of CLUSTERS) {
      const spread = d3.randomNormal(0, 9);
      for (let i = 0; i < 40; i++) {
        data.push({
          x: Math.max(2, Math.min(98, cluster.cx + spread())),
          y: Math.max(2, Math.min(98, cluster.cy + spread())),
          color: cluster.color,
          r: 3 + Math.random() * 4,
        });
      }
    }

    const x = d3.scaleLinear().domain([0, 100]);
    const y = d3.scaleLinear().domain([0, 100]);

    const svg = d3.select(svgEl);
    const dots = svg.append("g");
    const gx = svg.append("g");
    const gy = svg.append("g");

    let width = 0;
    let height = 0;
    let firstDraw = true;

    const styleAxis = (g: d3.Selection<SVGGElement, unknown, null, undefined>) => {
      g.selectAll("text").attr("fill", "rgba(255,255,255,0.55)").attr("font-size", 10);
      g.selectAll("line").attr("stroke", "rgba(255,255,255,0.12)");
      g.select(".domain").attr("stroke", "rgba(255,255,255,0.15)");
    };

    const draw = () => {
      width = container.clientWidth;
      height = container.clientHeight;
      svg.attr("viewBox", [0, 0, width, height]);
      x.range([MARGIN.left, width - MARGIN.right]);
      y.range([height - MARGIN.bottom, MARGIN.top]);

      const circles = dots
        .selectAll<SVGCircleElement, Point>("circle")
        .data(data)
        .join("circle")
        .attr("cx", (d) => x(d.x))
        .attr("cy", (d) => y(d.y))
        .attr("fill", (d) => d.color)
        .attr("fill-opacity", 0.75)
        .attr("stroke", (d) => d.color)
        .attr("stroke-opacity", 0.9);

      if (firstDraw) {
        circles
          .attr("r", 0)
          .transition()
          .delay((_, i) => i * 6)
          .duration(500)
          .ease(d3.easeBackOut)
          .attr("r", (d) => d.r);
        firstDraw = false;
      } else {
        circles.attr("r", (d) => d.r);
      }

      gx.attr("transform", `translate(0,${height - MARGIN.bottom})`)
        .call(d3.axisBottom(x).ticks(8).tickSizeOuter(0))
        .call(styleAxis);
      gy.attr("transform", `translate(${MARGIN.left},0)`)
        .call(d3.axisLeft(y).ticks(6).tickSizeOuter(0))
        .call(styleAxis);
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
      <div className="pointer-events-none absolute bottom-4 left-4 flex flex-wrap items-center gap-3 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
        <span className="inline-block h-2 w-2 rounded-full bg-orange-400" />
        D3.js · SVG
        {CLUSTERS.map((c) => (
          <span key={c.name} className="flex items-center gap-1 text-white/70">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: c.color }}
            />
            {c.name}
          </span>
        ))}
      </div>
    </div>
  );
}
