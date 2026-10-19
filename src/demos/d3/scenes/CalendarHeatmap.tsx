"use client";

import { useEffect, useRef } from "react";
import * as d3 from "d3";

type Day = { date: Date; value: number; col: number; row: number };

const WEEKS = 53;
const DAY_LABELS = ["Mon", "Wed", "Fri"];
const PAD = { top: 36, left: 40, right: 20, bottom: 8 };
const HEADER_SAFE = 80;

export default function CalendarHeatmap() {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const svgEl = svgRef.current;
    if (!container || !svgEl) return;

    const end = d3.timeDay(new Date());
    const start = d3.timeSunday.offset(d3.timeSunday(end), -(WEEKS - 1));
    const dates = d3.timeDays(start, d3.timeDay.offset(end, 1));

    const days: Day[] = dates.map((date) => {
      // A little weekly seasonality so it doesn't look like pure noise.
      const base = date.getDay() === 0 || date.getDay() === 6 ? 4 : 12;
      const value = Math.max(0, Math.round(base * Math.random() * 1.6));
      return {
        date,
        value,
        col: d3.timeSunday.count(start, date),
        row: date.getDay(),
      };
    });

    const maxValue = d3.max(days, (d) => d.value) ?? 1;
    const color = d3
      .scaleQuantize<string>()
      .domain([0, maxValue])
      .range(["#15181f", "#3b2f12", "#7a5a13", "#c08416", "#f59e0b"]);

    const svg = d3.select(svgEl);
    const rootG = svg.append("g");
    const cellsG = rootG.append("g");
    const monthsG = rootG.append("g");
    const daysG = rootG.append("g");
    const caption = rootG
      .append("text")
      .attr("fill", "rgba(255,255,255,0.75)")
      .attr("font-size", 12)
      .attr("x", PAD.left)
      .attr("y", 14)
      .text("Hover a day");

    const fmt = d3.timeFormat("%b %d, %Y");

    const draw = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      svg.attr("viewBox", [0, 0, width, height]);

      const availW = width - PAD.left - PAD.right;
      const cell = Math.max(6, availW / WEEKS);
      const gap = cell * 0.14;
      const size = cell - gap;
      const blockH = PAD.top + 7 * cell + PAD.bottom;
      const offsetY = Math.max(HEADER_SAFE, (height - blockH) / 2);

      rootG.attr("transform", `translate(0,${offsetY})`);

      cellsG
        .attr("transform", `translate(${PAD.left},${PAD.top})`)
        .selectAll<SVGRectElement, Day>("rect")
        .data(days)
        .join("rect")
        .attr("x", (d) => d.col * cell)
        .attr("y", (d) => d.row * cell)
        .attr("width", size)
        .attr("height", size)
        .attr("rx", 2)
        .attr("fill", (d) => color(d.value))
        .on("mouseover", (_, d) =>
          caption.text(`${fmt(d.date)} — ${d.value} contributions`),
        )
        .on("mouseout", () => caption.text("Hover a day"));

      const months = d3.timeMonths(d3.timeMonth(start), end);
      monthsG
        .attr("transform", `translate(${PAD.left},${PAD.top - 4})`)
        .selectAll<SVGTextElement, Date>("text")
        .data(months)
        .join("text")
        .attr("x", (m) => d3.timeSunday.count(start, m) * cell)
        .attr("y", 0)
        .attr("fill", "rgba(255,255,255,0.5)")
        .attr("font-size", 10)
        .text((m) => d3.timeFormat("%b")(m));

      daysG
        .attr("transform", `translate(${PAD.left - 6},${PAD.top})`)
        .selectAll<SVGTextElement, string>("text")
        .data(DAY_LABELS)
        .join("text")
        .attr("x", 0)
        .attr("y", (_, i) => (i * 2 + 1) * cell + size / 2)
        .attr("text-anchor", "end")
        .attr("fill", "rgba(255,255,255,0.5)")
        .attr("font-size", 9)
        .text((d) => d);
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
      <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
        <span className="inline-block h-2 w-2 rounded-full bg-orange-400" />
        D3.js · SVG
      </div>
    </div>
  );
}
