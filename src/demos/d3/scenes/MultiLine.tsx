"use client";

import { useEffect, useRef } from "react";
import * as d3 from "d3";

type Point = { t: number; v: number };
type Series = { name: string; color: string; values: Point[]; hidden: boolean };

const MARGIN = { top: 20, right: 20, bottom: 28, left: 40 };
const DAYS = 120;
const DEFS = [
  { name: "revenue", color: "#6366f1" },
  { name: "sessions", color: "#22d3ee" },
  { name: "signups", color: "#f472b6" },
  { name: "errors", color: "#f59e0b" },
];

export default function MultiLine() {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const svgEl = svgRef.current;
    if (!container || !svgEl) return;

    const day = 86_400_000;
    const start = Date.now() - DAYS * day;
    const series: Series[] = DEFS.map((def, si) => {
      let v = 40 + si * 10;
      const values: Point[] = [];
      for (let i = 0; i <= DAYS; i++) {
        v = Math.max(5, Math.min(95, v + (Math.random() - 0.5) * 10));
        values.push({ t: start + i * day, v });
      }
      return { ...def, values, hidden: false };
    });

    const x = d3.scaleTime().domain([start, Date.now()]);
    const y = d3.scaleLinear().domain([0, 100]);
    const bisect = d3.bisector<Point, number>((d) => d.t).center;

    const svg = d3.select(svgEl);
    const clipId = "ml-clip";
    svg
      .append("defs")
      .append("clipPath")
      .attr("id", clipId)
      .append("rect");

    const plot = svg.append("g").attr("clip-path", `url(#${clipId})`);
    const linesG = plot.append("g");
    const gx = svg.append("g");
    const gy = svg.append("g");
    const legend = svg.append("g");

    const focus = svg.append("g").style("opacity", 0);
    const focusLine = focus
      .append("line")
      .attr("stroke", "rgba(255,255,255,0.35)")
      .attr("stroke-dasharray", "4 3");

    let width = 0;
    let height = 0;
    let transform = d3.zoomIdentity;

    const styleAxis = (g: d3.Selection<SVGGElement, unknown, null, undefined>) => {
      g.selectAll("text").attr("fill", "rgba(255,255,255,0.55)").attr("font-size", 10);
      g.selectAll("line").attr("stroke", "rgba(255,255,255,0.12)");
      g.select(".domain").attr("stroke", "rgba(255,255,255,0.15)");
    };

    const redraw = () => {
      const zx = transform.rescaleX(x);
      const line = d3
        .line<Point>()
        .x((d) => zx(d.t))
        .y((d) => y(d.v))
        .curve(d3.curveMonotoneX);

      linesG
        .selectAll<SVGPathElement, Series>("path")
        .data(
          series.filter((s) => !s.hidden),
          (d) => d.name,
        )
        .join("path")
        .attr("fill", "none")
        .attr("stroke", (d) => d.color)
        .attr("stroke-width", 1.8)
        .attr("stroke-linejoin", "round")
        .attr("d", (d) => line(d.values));

      gx.attr("transform", `translate(0,${height - MARGIN.bottom})`)
        .call(d3.axisBottom(zx).ticks(6).tickSizeOuter(0))
        .call(styleAxis);
    };

    const drawLegend = () => {
      const item = legend
        .selectAll<SVGGElement, Series>("g")
        .data(series, (d) => d.name)
        .join((enter) => {
          const g = enter.append("g").style("cursor", "pointer");
          g.append("rect").attr("width", 10).attr("height", 10).attr("rx", 2);
          g.append("text")
            .attr("x", 15)
            .attr("y", 9)
            .attr("font-size", 11)
            .attr("fill", "rgba(255,255,255,0.75)");
          return g;
        })
        .attr("transform", (_, i) => `translate(${MARGIN.left + i * 92},${MARGIN.top - 8})`)
        .style("opacity", (d) => (d.hidden ? 0.35 : 1))
        .on("click", (_, d) => {
          d.hidden = !d.hidden;
          drawLegend();
          redraw();
        });
      item.select("rect").attr("fill", (d) => d.color);
      item.select("text").text((d) => d.name);
    };

    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 10])
      .on("zoom", (event) => {
        transform = event.transform;
        redraw();
      });

    const resize = () => {
      width = container.clientWidth;
      height = container.clientHeight;
      svg.attr("viewBox", [0, 0, width, height]);
      x.range([MARGIN.left, width - MARGIN.right]);
      y.range([height - MARGIN.bottom, MARGIN.top]);

      svg
        .select<SVGRectElement>(`#${clipId} rect`)
        .attr("x", MARGIN.left)
        .attr("y", MARGIN.top)
        .attr("width", Math.max(0, width - MARGIN.left - MARGIN.right))
        .attr("height", Math.max(0, height - MARGIN.top - MARGIN.bottom));

      gy.attr("transform", `translate(${MARGIN.left},0)`)
        .call(d3.axisLeft(y).ticks(5).tickSizeOuter(0))
        .call(styleAxis);

      focusLine.attr("y1", MARGIN.top).attr("y2", height - MARGIN.bottom);

      zoom
        .extent([
          [MARGIN.left, MARGIN.top],
          [width - MARGIN.right, height - MARGIN.bottom],
        ])
        .translateExtent([
          [MARGIN.left, -Infinity],
          [width - MARGIN.right, Infinity],
        ]);
      svg.call(zoom);

      drawLegend();
      redraw();
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    const onMove = (event: PointerEvent) => {
      const [px] = d3.pointer(event, svgEl);
      if (px < MARGIN.left || px > width - MARGIN.right) {
        focus.style("opacity", 0);
        return;
      }
      const zx = transform.rescaleX(x);
      const t = zx.invert(px).getTime();
      focus.style("opacity", 1).attr("transform", null);
      focusLine.attr("x1", px).attr("x2", px);

      const dots = focus
        .selectAll<SVGGElement, Series>("g.pt")
        .data(series.filter((s) => !s.hidden), (d) => d.name)
        .join((enter) => {
          const g = enter.append("g").attr("class", "pt");
          g.append("circle").attr("r", 4).attr("stroke", "#0a0a0f").attr("stroke-width", 1.5);
          g.append("text").attr("x", 8).attr("font-size", 11).attr("dy", "0.32em");
          return g;
        });
      dots.each(function (s) {
        const i = bisect(s.values, t);
        const d = s.values[i];
        const g = d3.select(this);
        g.attr("transform", `translate(${zx(d.t)},${y(d.v)})`);
        g.select("circle").attr("fill", s.color);
        g.select("text").attr("fill", s.color).text(d.v.toFixed(0));
      });
    };
    const onLeave = () => focus.style("opacity", 0);
    svgEl.addEventListener("pointermove", onMove);
    svgEl.addEventListener("pointerleave", onLeave);

    return () => {
      svgEl.removeEventListener("pointermove", onMove);
      svgEl.removeEventListener("pointerleave", onLeave);
      resizeObserver.disconnect();
      svg.on(".zoom", null);
      svg.selectAll("*").remove();
    };
  }, []);

  return (
    <div ref={containerRef} className="relative h-full w-full bg-[#0a0a0f]">
      <svg ref={svgRef} className="block h-full w-full" />
      <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
        <span className="inline-block h-2 w-2 rounded-full bg-orange-400" />
        D3.js · SVG · scroll to zoom · click legend to toggle
      </div>
    </div>
  );
}
