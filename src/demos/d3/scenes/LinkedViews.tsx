"use client";

import { useEffect, useRef } from "react";
import * as d3 from "d3";

type Point = { x: number; y: number; group: string };

const GROUPS = [
  { name: "enterprise", color: "#6366f1" },
  { name: "pro", color: "#22d3ee" },
  { name: "free", color: "#f472b6" },
];
const MARGIN = { top: 20, right: 16, bottom: 28, left: 36 };

export default function LinkedViews() {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const svgEl = svgRef.current;
    if (!container || !svgEl) return;

    const points: Point[] = [];
    for (const group of GROUPS) {
      const nx = d3.randomNormal(group.name === "enterprise" ? 70 : group.name === "pro" ? 50 : 30, 10);
      const ny = d3.randomNormal(group.name === "enterprise" ? 65 : group.name === "pro" ? 48 : 28, 9);
      for (let i = 0; i < 40; i++) {
        points.push({
          x: Math.max(2, Math.min(98, nx())),
          y: Math.max(2, Math.min(98, ny())),
          group: group.name,
        });
      }
    }
    const color = d3.scaleOrdinal(
      GROUPS.map((g) => g.name),
      GROUPS.map((g) => g.color),
    );

    const svg = d3.select(svgEl);
    const scatter = svg.append("g");
    const barsG = svg.append("g");
    const gxS = svg.append("g");
    const gyS = svg.append("g");
    const gxB = svg.append("g");
    const gyB = svg.append("g");

    const xS = d3.scaleLinear().domain([0, 100]);
    const yS = d3.scaleLinear().domain([0, 100]);
    const xB = d3.scaleBand<string>().domain(GROUPS.map((g) => g.name)).padding(0.3);
    const yB = d3.scaleLinear();

    const styleAxis = (g: d3.Selection<SVGGElement, unknown, null, undefined>) => {
      g.selectAll("text").attr("fill", "rgba(255,255,255,0.55)").attr("font-size", 10);
      g.selectAll("line").attr("stroke", "rgba(255,255,255,0.12)");
      g.select(".domain").attr("stroke", "rgba(255,255,255,0.15)");
    };

    let selected: Point[] | null = null;

    const counts = (set: Point[]) =>
      GROUPS.map((g) => ({
        name: g.name,
        value: set.filter((p) => p.group === g.name).length,
      }));

    const drawBars = (set: Point[], width: number, height: number, split: number) => {
      const data = counts(set);
      xB.range([split + 28, width - MARGIN.right]);
      yB.domain([0, d3.max(data, (d) => d.value) ?? 1]).range([height - MARGIN.bottom, MARGIN.top]);
      barsG
        .selectAll("rect")
        .data(data)
        .join("rect")
        .attr("x", (d) => xB(d.name) ?? 0)
        .attr("width", xB.bandwidth())
        .attr("y", (d) => yB(d.value))
        .attr("height", (d) => yB(0) - yB(d.value))
        .attr("rx", 4)
        .attr("fill", (d) => color(d.name));
      gxB
        .attr("transform", `translate(0,${height - MARGIN.bottom})`)
        .call(d3.axisBottom(xB).tickSizeOuter(0))
        .call(styleAxis);
      gyB
        .attr("transform", `translate(${split + 28},0)`)
        .call(d3.axisLeft(yB).ticks(5).tickSizeOuter(0))
        .call(styleAxis);
    };

    const draw = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width < 8 || height < 8) return;
      svg.attr("viewBox", [0, 0, width, height]);
      const split = width * 0.58;
      xS.range([MARGIN.left, split - 12]);
      yS.range([height - MARGIN.bottom, MARGIN.top]);

      scatter
        .selectAll("circle")
        .data(points)
        .join("circle")
        .attr("cx", (d) => xS(d.x))
        .attr("cy", (d) => yS(d.y))
        .attr("r", 4)
        .attr("fill", (d) => color(d.group))
        .attr("fill-opacity", 0.75);

      gxS
        .attr("transform", `translate(0,${height - MARGIN.bottom})`)
        .call(d3.axisBottom(xS).ticks(5).tickSizeOuter(0))
        .call(styleAxis);
      gyS
        .attr("transform", `translate(${MARGIN.left},0)`)
        .call(d3.axisLeft(yS).ticks(5).tickSizeOuter(0))
        .call(styleAxis);

      const brush = d3
        .brush()
        .extent([
          [MARGIN.left, MARGIN.top],
          [split - 12, height - MARGIN.bottom],
        ])
        .on("end", (event) => {
          if (!event.selection) {
            selected = null;
            drawBars(points, width, height, split);
            return;
          }
          const [[x0, y0], [x1, y1]] = event.selection as [[number, number], [number, number]];
          selected = points.filter((p) => {
            const px = xS(p.x);
            const py = yS(p.y);
            return px >= x0 && px <= x1 && py >= y0 && py <= y1;
          });
          drawBars(selected, width, height, split);
        });

      scatter
        .selectAll<SVGGElement, unknown>(".brush")
        .data([0])
        .join("g")
        .attr("class", "brush")
        .call(brush as never);
      scatter.selectAll(".selection").attr("fill", "#fff").attr("fill-opacity", 0.08);
      drawBars(selected ?? points, width, height, split);
    };

    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(container);
    return () => {
      ro.disconnect();
      svg.selectAll("*").remove();
    };
  }, []);

  return (
    <div ref={containerRef} className="relative h-full w-full bg-[#0a0a0f]">
      <svg ref={svgRef} className="block h-full w-full" />
      <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-3 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
        <span className="inline-block h-2 w-2 rounded-full bg-orange-400" />
        D3.js · SVG · brush scatter to filter bars
        {GROUPS.map((g) => (
          <span key={g.name} className="flex items-center gap-1 text-white/70">
            <span className="h-2 w-2 rounded-full" style={{ background: g.color }} />
            {g.name}
          </span>
        ))}
      </div>
    </div>
  );
}
