"use client";

import { useEffect, useRef } from "react";
import * as d3 from "d3";

type Datum = { name: string; value: number };
type Arc = d3.PieArcDatum<Datum>;
interface ArcPath extends SVGPathElement {
  _current?: Arc;
}

const NAMES = ["render", "physics", "audio", "input", "network"];
const PALETTE = ["#6366f1", "#22d3ee", "#f472b6", "#f59e0b", "#34d399"];

export default function DonutChart() {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const svgEl = svgRef.current;
    if (!container || !svgEl) return;

    const data: Datum[] = NAMES.map((name) => ({
      name,
      value: 20 + Math.random() * 80,
    }));

    const color = d3.scaleOrdinal<string, string>(NAMES, PALETTE);
    const pie = d3
      .pie<Datum>()
      .value((d) => d.value)
      .sort(null);

    const svg = d3.select(svgEl);
    const root = svg.append("g");
    const slices = root.append("g");
    const totalLabel = root
      .append("text")
      .attr("text-anchor", "middle")
      .attr("fill", "#ffffff")
      .attr("font-size", 28)
      .attr("font-weight", 600)
      .attr("dy", "-0.1em");
    const totalCaption = root
      .append("text")
      .attr("text-anchor", "middle")
      .attr("fill", "rgba(255,255,255,0.5)")
      .attr("font-size", 12)
      .attr("dy", "1.4em")
      .text("total");

    let radius = 0;
    let arc: d3.Arc<unknown, Arc>;

    function arcTween(this: ArcPath, a: Arc) {
      const i = d3.interpolate(this._current ?? a, a);
      this._current = i(1);
      return (t: number) => arc(i(t)) as string;
    }

    const draw = (animate: boolean) => {
      slices
        .selectAll<ArcPath, Arc>("path")
        .data(pie(data), (d) => d.data.name)
        .join((enter) =>
          enter
            .append("path")
            .attr("fill", (d) => color(d.data.name))
            .attr("stroke", "#0a0a0f")
            .attr("stroke-width", 2)
            .each(function (d) {
              (this as ArcPath)._current = { ...d, endAngle: d.startAngle };
            }),
        )
        .transition()
        .duration(animate ? 750 : 0)
        .attrTween("d", arcTween);

      const total = d3.sum(data, (d) => d.value);
      totalLabel.text(Math.round(total).toString());
    };

    const resize = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      svg.attr("viewBox", [0, 0, width, height]);
      root.attr("transform", `translate(${width / 2},${height / 2})`);
      radius = Math.max(10, Math.min(width, height) / 2 - 24);
      arc = d3
        .arc<Arc>()
        .innerRadius(radius * 0.62)
        .outerRadius(radius)
        .cornerRadius(4)
        .padAngle(0.012);
      draw(false);
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    const timer = window.setInterval(() => {
      data.forEach((d) => (d.value = 20 + Math.random() * 80));
      draw(true);
    }, 2500);

    return () => {
      window.clearInterval(timer);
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
        {NAMES.map((name, i) => (
          <span key={name} className="flex items-center gap-1 text-white/70">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: PALETTE[i] }}
            />
            {name}
          </span>
        ))}
      </div>
    </div>
  );
}
