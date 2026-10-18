"use client";

import { useEffect, useRef } from "react";
import * as d3 from "d3";

type Point = { x: number; y: number };

const N = 48;
const MARGIN = { top: 20, right: 20, bottom: 28, left: 36 };

export default function AreaChart() {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const svgEl = svgRef.current;
    if (!container || !svgEl) return;

    const data: Point[] = d3.range(N).map((i) => ({
      x: i,
      y: Math.max(
        6,
        Math.min(94, 50 + 28 * Math.sin(i / 6) + (Math.random() - 0.5) * 16),
      ),
    }));

    const x = d3.scaleLinear().domain([0, N - 1]);
    const y = d3.scaleLinear().domain([0, 100]);

    const svg = d3.select(svgEl);

    const defs = svg.append("defs");
    const gradient = defs
      .append("linearGradient")
      .attr("id", "area-fill")
      .attr("x1", 0)
      .attr("y1", 0)
      .attr("x2", 0)
      .attr("y2", 1);
    gradient.append("stop").attr("offset", "0%").attr("stop-color", "#6366f1").attr("stop-opacity", 0.55);
    gradient.append("stop").attr("offset", "100%").attr("stop-color", "#6366f1").attr("stop-opacity", 0);

    const areaPath = svg.append("path").attr("fill", "url(#area-fill)");
    const linePath = svg
      .append("path")
      .attr("fill", "none")
      .attr("stroke", "#818cf8")
      .attr("stroke-width", 2);
    const gx = svg.append("g");
    const gy = svg.append("g");

    const focus = svg.append("g").style("opacity", 0);
    const focusLine = focus
      .append("line")
      .attr("stroke", "rgba(255,255,255,0.4)")
      .attr("stroke-dasharray", "4 3");
    const focusDot = focus
      .append("circle")
      .attr("r", 4)
      .attr("fill", "#ffffff");
    const focusText = focus
      .append("text")
      .attr("fill", "#ffffff")
      .attr("font-size", 12)
      .attr("text-anchor", "middle")
      .attr("dy", "-0.8em");

    const area = d3
      .area<Point>()
      .x((d) => x(d.x))
      .y0(() => y(0))
      .y1((d) => y(d.y))
      .curve(d3.curveMonotoneX);
    const line = d3
      .line<Point>()
      .x((d) => x(d.x))
      .y((d) => y(d.y))
      .curve(d3.curveMonotoneX);

    const bisect = d3.bisector<Point, number>((d) => d.x).center;

    let width = 0;
    let height = 0;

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

      areaPath.attr("d", area(data));
      linePath.attr("d", line(data));

      gx.attr("transform", `translate(0,${height - MARGIN.bottom})`)
        .call(d3.axisBottom(x).ticks(8).tickSizeOuter(0))
        .call(styleAxis);
      gy.attr("transform", `translate(${MARGIN.left},0)`)
        .call(d3.axisLeft(y).ticks(5).tickSizeOuter(0))
        .call(styleAxis);

      focusLine.attr("y1", MARGIN.top).attr("y2", height - MARGIN.bottom);
    };

    draw();
    const resizeObserver = new ResizeObserver(draw);
    resizeObserver.observe(container);

    const onMove = (event: PointerEvent) => {
      const [px] = d3.pointer(event, svgEl);
      const xi = Math.round(x.invert(px));
      const i = bisect(data, xi);
      const d = data[i];
      if (!d) return;
      focus.style("opacity", 1);
      focusLine.attr("x1", x(d.x)).attr("x2", x(d.x));
      focusDot.attr("cx", x(d.x)).attr("cy", y(d.y));
      focusText.attr("x", x(d.x)).attr("y", y(d.y)).text(d.y.toFixed(0));
    };
    const onLeave = () => focus.style("opacity", 0);

    svgEl.addEventListener("pointermove", onMove);
    svgEl.addEventListener("pointerleave", onLeave);

    return () => {
      svgEl.removeEventListener("pointermove", onMove);
      svgEl.removeEventListener("pointerleave", onLeave);
      resizeObserver.disconnect();
      svg.selectAll("*").remove();
    };
  }, []);

  return (
    <div ref={containerRef} className="relative h-full w-full bg-[#0a0a0f]">
      <svg ref={svgRef} className="block h-full w-full" />
      <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
        <span className="inline-block h-2 w-2 rounded-full bg-orange-400" />
        D3.js · SVG · hover to inspect
      </div>
    </div>
  );
}
