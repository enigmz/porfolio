"use client";

import { useEffect, useRef } from "react";
import * as d3 from "d3";

type Point = { t: Date; v: number };

const DAYS = 365;
const MARGIN = { top: 16, right: 16, bottom: 8, left: 40 };
const CONTEXT_H = 72;

export default function FocusContext() {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const svgEl = svgRef.current;
    if (!container || !svgEl) return;

    const start = d3.timeDay.offset(new Date(), -DAYS);
    let v = 40;
    const data: Point[] = d3.timeDay.range(start, new Date()).map((t) => {
      v = Math.max(8, Math.min(92, v + (Math.random() - 0.48) * 6));
      return { t, v };
    });

    const svg = d3.select(svgEl);
    const focus = svg.append("g");
    const context = svg.append("g");
    const focusPath = focus.append("path").attr("fill", "none").attr("stroke", "#818cf8").attr("stroke-width", 2);
    const contextPath = context.append("path").attr("fill", "none").attr("stroke", "#6366f1").attr("stroke-width", 1.2);
    const gxFocus = focus.append("g");
    const gyFocus = focus.append("g");
    const gxContext = context.append("g");

    const xFocus = d3.scaleTime();
    const xContext = d3.scaleTime().domain(d3.extent(data, (d) => d.t) as [Date, Date]);
    const y = d3.scaleLinear().domain([0, 100]);

    const lineFocus = d3
      .line<Point>()
      .x((d) => xFocus(d.t))
      .y((d) => y(d.v))
      .curve(d3.curveMonotoneX);
    const lineContext = d3
      .line<Point>()
      .x((d) => xContext(d.t))
      .y((d) => y(d.v))
      .curve(d3.curveMonotoneX);

    const styleAxis = (g: d3.Selection<SVGGElement, unknown, null, undefined>) => {
      g.selectAll("text").attr("fill", "rgba(255,255,255,0.55)").attr("font-size", 10);
      g.selectAll("line").attr("stroke", "rgba(255,255,255,0.12)");
      g.select(".domain").attr("stroke", "rgba(255,255,255,0.15)");
    };

    let width = 0;
    let focusH = 0;

    const renderFocus = () => {
      focusPath.attr("d", lineFocus(data));
      gxFocus
        .attr("transform", `translate(0,${focusH})`)
        .call(d3.axisBottom<Date>(xFocus).ticks(6).tickSizeOuter(0))
        .call(styleAxis);
    };

    const brush = d3
      .brushX()
      .on("brush end", (event) => {
        if (!event.selection) return;
        const [a, b] = event.selection as [number, number];
        xFocus.domain([xContext.invert(a), xContext.invert(b)]);
        renderFocus();
      });

    const draw = () => {
      width = container.clientWidth;
      const height = container.clientHeight;
      if (width < 8 || height < 8) return;
      svg.attr("viewBox", [0, 0, width, height]);
      focusH = height - CONTEXT_H - 36;
      xFocus.range([MARGIN.left, width - MARGIN.right]);
      xContext.range([MARGIN.left, width - MARGIN.right]);
      y.range([focusH, MARGIN.top]);

      focus.attr("transform", "translate(0,0)");
      context.attr("transform", `translate(0,${focusH + 28})`);

      xFocus.domain(xContext.domain());
      renderFocus();
      contextPath.attr("d", lineContext(data));
      gxContext
        .attr("transform", `translate(0,${CONTEXT_H - 18})`)
        .call(d3.axisBottom<Date>(xContext).ticks(6).tickSizeOuter(0))
        .call(styleAxis);
      gyFocus
        .attr("transform", `translate(${MARGIN.left},0)`)
        .call(d3.axisLeft(y).ticks(5).tickSizeOuter(0))
        .call(styleAxis);

      brush.extent([
        [MARGIN.left, 0],
        [width - MARGIN.right, CONTEXT_H - 18],
      ]);
      context
        .selectAll<SVGGElement, unknown>(".brush")
        .data([0])
        .join("g")
        .attr("class", "brush")
        .call(brush as never);
      context.selectAll(".selection").attr("fill", "#6366f1").attr("fill-opacity", 0.25);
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
      <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
        <span className="inline-block h-2 w-2 rounded-full bg-orange-400" />
        D3.js · SVG · brush the lower chart
      </div>
    </div>
  );
}
