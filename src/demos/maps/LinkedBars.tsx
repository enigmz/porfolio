"use client";

import { useEffect, useRef } from "react";
import * as d3 from "d3";
import { colorForMetric, spainCcaa } from "./spain-ccaa";

const MARGIN = { top: 8, right: 28, bottom: 8, left: 86 };
const rows = spainCcaa.features
  .map((feature) => feature.properties)
  .sort((a, b) => b.metric - a.metric);

export default function LinkedBars({
  selected,
  onSelect,
}: {
  selected: string | null;
  onSelect: (name: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const selectedRef = useRef(selected);
  const onSelectRef = useRef(onSelect);
  selectedRef.current = selected;
  onSelectRef.current = onSelect;

  useEffect(() => {
    const container = containerRef.current;
    const svgEl = svgRef.current;
    if (!container || !svgEl) return;

    const svg = d3.select(svgEl);
    const bars = svg.append("g");
    const labels = svg.append("g");
    const values = svg.append("g");
    const x = d3.scaleLinear().domain([0, 90]);
    const y = d3.scaleBand<string>().domain(rows.map((row) => row.name)).padding(0.18);

    const draw = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width < 8 || height < 8) return;
      svg.attr("viewBox", [0, 0, width, height]);
      x.range([MARGIN.left, width - MARGIN.right]);
      y.range([MARGIN.top, height - MARGIN.bottom]);

      bars
        .selectAll("rect")
        .data(rows)
        .join("rect")
        .attr("x", MARGIN.left)
        .attr("y", (d) => y(d.name) ?? 0)
        .attr("height", y.bandwidth())
        .attr("width", (d) => x(d.metric) - MARGIN.left)
        .attr("rx", 3)
        .attr("fill", (d) => colorForMetric(d.metric))
        .attr("opacity", (d) => (selectedRef.current && d.name !== selectedRef.current ? 0.35 : 1))
        .attr("stroke", (d) => (d.name === selectedRef.current ? "#fff" : "transparent"))
        .attr("stroke-width", 1.5)
        .attr("tabindex", 0)
        .attr("role", "button")
        .attr("aria-pressed", (d) => (d.name === selectedRef.current ? "true" : "false"))
        .attr("aria-label", (d) => `${d.name}, remote-work index ${d.metric}`)
        .style("cursor", "pointer")
        .on("click", (_, d) => onSelectRef.current(d.name))
        .on("keydown", (event, d) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onSelectRef.current(d.name);
          }
        });

      labels
        .selectAll("text")
        .data(rows)
        .join("text")
        .attr("x", MARGIN.left - 6)
        .attr("y", (d) => (y(d.name) ?? 0) + y.bandwidth() / 2)
        .attr("dy", "0.35em")
        .attr("text-anchor", "end")
        .attr("fill", "rgba(255,255,255,0.7)")
        .attr("font-size", 10)
        .text((d) => d.name);

      values
        .selectAll("text")
        .data(rows)
        .join("text")
        .attr("x", (d) => x(d.metric) + 4)
        .attr("y", (d) => (y(d.name) ?? 0) + y.bandwidth() / 2)
        .attr("dy", "0.35em")
        .attr("fill", "rgba(255,255,255,0.55)")
        .attr("font-size", 10)
        .text((d) => d.metric);
    };

    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(container);
    return () => {
      ro.disconnect();
      svg.selectAll("*").remove();
    };
  }, []);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    d3.select(svgEl)
      .selectAll<SVGRectElement, (typeof rows)[number]>("rect")
      .attr("opacity", (d) => (selected && d.name !== selected ? 0.35 : 1))
      .attr("stroke", (d) => (d.name === selected ? "#fff" : "transparent"))
      .attr("aria-pressed", (d) => (d.name === selected ? "true" : "false"));
  }, [selected]);

  return (
    <div
      role="region"
      aria-label="Remote-work index"
      className="absolute left-4 top-16 z-10 flex h-[min(68vh,34rem)] w-80 flex-col overflow-hidden rounded-xl border border-white/10 bg-black/70 text-white backdrop-blur"
    >
      <h2 className="border-b border-white/10 px-3 py-2 text-xs font-medium uppercase tracking-widest text-white/55">
        Remote-work index
      </h2>
      <div ref={containerRef} className="min-h-0 flex-1">
        <svg ref={svgRef} className="block h-full w-full" role="img" aria-label="Bar chart of remote-work index by region" />
      </div>
    </div>
  );
}
