"use client";

import { useEffect, useRef } from "react";
import * as d3 from "d3";

type Point = { t: number; v: number };

const CHANNELS = [
  { name: "alpha", color: "#6366f1" },
  { name: "beta", color: "#22d3ee" },
  { name: "gamma", color: "#f472b6" },
];

const WINDOW_MS = 10_000;
const SAMPLE_MS = 120;
const MARGIN = { top: 16, right: 20, bottom: 26, left: 36 };

export default function StreamingLines() {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const svgEl = svgRef.current;
    if (!container || !svgEl) return;

    const now = Date.now();
    const series: Point[][] = CHANNELS.map((_, ci) => {
      const points: Point[] = [];
      let v = 30 + ci * 20;
      for (let t = now - WINDOW_MS; t <= now; t += SAMPLE_MS) {
        v = Math.max(5, Math.min(95, v + (Math.random() - 0.5) * 8));
        points.push({ t, v });
      }
      return points;
    });

    const x = d3.scaleTime();
    const y = d3.scaleLinear().domain([0, 100]);

    const line = d3
      .line<Point>()
      .x((d) => x(d.t))
      .y((d) => y(d.v))
      .curve(d3.curveMonotoneX);

    const svg = d3.select(svgEl);
    const root = svg.append("g");
    const gx = root.append("g");
    const gy = root.append("g");

    const paths = CHANNELS.map((channel, ci) =>
      root
        .append("path")
        .datum(series[ci])
        .attr("fill", "none")
        .attr("stroke", channel.color)
        .attr("stroke-width", 2)
        .attr("stroke-linejoin", "round")
        .attr("stroke-linecap", "round"),
    );

    let width = 0;
    let height = 0;

    const resize = () => {
      width = container.clientWidth;
      height = container.clientHeight;
      svg.attr("viewBox", [0, 0, width, height]);
      x.range([MARGIN.left, width - MARGIN.right]);
      y.range([height - MARGIN.bottom, MARGIN.top]);
      root.attr("transform", null);
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    const styleAxis = (g: d3.Selection<SVGGElement, unknown, null, undefined>) => {
      g.selectAll("text").attr("fill", "rgba(255,255,255,0.5)").attr("font-size", 10);
      g.selectAll("line").attr("stroke", "rgba(255,255,255,0.12)");
      g.select(".domain").attr("stroke", "rgba(255,255,255,0.15)");
    };

    const sampler = window.setInterval(() => {
      const t = Date.now();
      series.forEach((points) => {
        const last = points[points.length - 1]?.v ?? 50;
        const v = Math.max(5, Math.min(95, last + (Math.random() - 0.5) * 8));
        points.push({ t, v });
        // Drop points that scrolled out of the window (keep a small buffer).
        const cutoff = t - WINDOW_MS - SAMPLE_MS * 2;
        while (points.length > 2 && points[0].t < cutoff) points.shift();
      });
    }, SAMPLE_MS);

    let frame = 0;
    const render = () => {
      const t = Date.now();
      x.domain([t - WINDOW_MS, t]);

      gx.attr("transform", `translate(0,${height - MARGIN.bottom})`)
        .call(
          d3
            .axisBottom<Date>(x)
            .ticks(6)
            .tickSizeOuter(0)
            .tickFormat(d3.timeFormat("%M:%S") as (d: Date) => string),
        )
        .call(styleAxis);

      gy.attr("transform", `translate(${MARGIN.left},0)`)
        .call(d3.axisLeft(y).ticks(5).tickSizeOuter(0))
        .call(styleAxis);

      paths.forEach((path) => path.attr("d", line));

      frame = requestAnimationFrame(render);
    };
    render();

    return () => {
      window.clearInterval(sampler);
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      svg.selectAll("*").remove();
    };
  }, []);

  return (
    <div ref={containerRef} className="relative h-full w-full bg-[#0a0a0f]">
      <svg ref={svgRef} className="block h-full w-full" />
      <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-3 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
        <span className="inline-block h-2 w-2 rounded-full bg-orange-400" />
        D3.js · SVG
        {CHANNELS.map((c) => (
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
