"use client";

import { useEffect, useRef } from "react";
import * as d3 from "d3";

type Datum = { label: string; value: number };

const LABELS = ["A", "B", "C", "D", "E", "F", "G", "H"];
const MARGIN = { top: 20, right: 16, bottom: 28, left: 36 };

export default function BarChart() {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const svgEl = svgRef.current;
    if (!container || !svgEl) return;

    const data: Datum[] = LABELS.map((label) => ({
      label,
      value: 15 + Math.random() * 80,
    }));

    const x = d3.scaleBand<string>().domain(LABELS).padding(0.22);
    const y = d3.scaleLinear().domain([0, 100]);
    const color = d3.scaleSequential(d3.interpolateCool).domain([0, 100]);

    const svg = d3.select(svgEl);
    const barsG = svg.append("g");
    const gx = svg.append("g");
    const gy = svg.append("g");

    let width = 0;
    let height = 0;

    const styleAxis = (g: d3.Selection<SVGGElement, unknown, null, undefined>) => {
      g.selectAll("text").attr("fill", "rgba(255,255,255,0.55)").attr("font-size", 11);
      g.selectAll("line").attr("stroke", "rgba(255,255,255,0.12)");
      g.select(".domain").attr("stroke", "rgba(255,255,255,0.15)");
    };

    const draw = (animate: boolean) => {
      if (width === 0 || height === 0) return;

      x.range([MARGIN.left, width - MARGIN.right]);
      y.range([height - MARGIN.bottom, MARGIN.top]);

      barsG
        .selectAll<SVGRectElement, Datum>("rect")
        .data(data, (d) => d.label)
        .join((enter) =>
          enter
            .append("rect")
            .attr("x", (d) => x(d.label) ?? 0)
            .attr("width", x.bandwidth())
            .attr("y", y(0))
            .attr("height", 0)
            .attr("rx", 4),
        )
        .attr("fill", (d) => color(d.value))
        .transition()
        .duration(animate ? 750 : 0)
        .ease(d3.easeCubicOut)
        .attr("x", (d) => x(d.label) ?? 0)
        .attr("width", x.bandwidth())
        .attr("y", (d) => y(d.value))
        .attr("height", (d) => y(0) - y(d.value));

      gx.attr("transform", `translate(0,${height - MARGIN.bottom})`)
        .call(d3.axisBottom(x).tickSizeOuter(0))
        .call(styleAxis);

      gy.attr("transform", `translate(${MARGIN.left},0)`)
        .call(d3.axisLeft(y).ticks(5).tickSizeOuter(0))
        .call(styleAxis);
    };

    const resize = () => {
      width = container.clientWidth;
      height = container.clientHeight;
      svg.attr("viewBox", [0, 0, width, height]);
      draw(false);
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    const timer = window.setInterval(() => {
      data.forEach((d) => (d.value = 15 + Math.random() * 80));
      draw(true);
    }, 2200);

    return () => {
      window.clearInterval(timer);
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
