"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import { motionMs } from "@/lib/motion";

type StepMeta = { name: string; color: string };
type Laid = StepMeta & { value: number; rate: number; prev: number; drop: number };

const META: StepMeta[] = [
  { name: "Visitors", color: "#6366f1" },
  { name: "Signup", color: "#818cf8" },
  { name: "Activate", color: "#22d3ee" },
  { name: "Purchase", color: "#34d399" },
];

const INITIAL_VISITORS = 10000;
const INITIAL_RATES = [42, 50, 41];

const fmt = d3.format(",");

function layout(visitors: number, rates: number[]): Laid[] {
  const values = [visitors];
  for (const rate of rates) {
    values.push(Math.round(values[values.length - 1] * (rate / 100)));
  }
  return META.map((meta, i) => ({
    ...meta,
    value: values[i],
    rate: i === 0 ? 100 : rates[i - 1],
    prev: i === 0 ? values[0] : values[i - 1],
    drop: i === 0 ? 0 : values[i - 1] - values[i],
  }));
}

export default function Funnel() {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const tipTitleRef = useRef<HTMLParagraphElement>(null);
  const tipValueRef = useRef<HTMLParagraphElement>(null);
  const [visitors, setVisitors] = useState(INITIAL_VISITORS);
  const [rates, setRates] = useState(INITIAL_RATES);
  const [showDrop, setShowDrop] = useState(true);
  const laid = useMemo(() => layout(visitors, rates), [visitors, rates]);
  const settingsRef = useRef({ laid, showDrop });
  const drawRef = useRef<(animate: boolean) => void>(() => {});

  useEffect(() => {
    const container = containerRef.current;
    const svgEl = svgRef.current;
    const tooltip = tooltipRef.current;
    const tipTitle = tipTitleRef.current;
    const tipValue = tipValueRef.current;
    if (!container || !svgEl || !tooltip || !tipTitle || !tipValue) return;

    const svg = d3.select(svgEl);
    const g = svg.append("g");

    const hideTooltip = () => {
      tooltip.style.opacity = "0";
    };

    const placeTooltip = (event: PointerEvent) => {
      const bounds = container.getBoundingClientRect();
      const pad = 12;
      const tw = tooltip.offsetWidth;
      const th = tooltip.offsetHeight;
      let left = event.clientX - bounds.left + 16;
      let top = event.clientY - bounds.top + 16;
      if (left + tw > bounds.width - pad) left = event.clientX - bounds.left - tw - 12;
      if (top + th > bounds.height - pad) top = event.clientY - bounds.top - th - 12;
      tooltip.style.left = `${Math.max(pad, left)}px`;
      tooltip.style.top = `${Math.max(pad, top)}px`;
    };

    const pathOf = (d: Laid, i: number, width: number, rowH: number, current: Laid[]) => {
      const padX = 56;
      const max = current[0]?.value || 1;
      const mid = width / 2;
      const topW = (d.value / max) * (width - padX * 2);
      const next = current[i + 1]?.value ?? d.value;
      const botW = (next / max) * (width - padX * 2);
      const y0 = 8;
      const y1 = rowH - 10;
      return `M ${mid - topW / 2} ${y0} L ${mid + topW / 2} ${y0} L ${mid + botW / 2} ${y1} L ${mid - botW / 2} ${y1} Z`;
    };

    const draw = (animate: boolean) => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width < 8 || height < 8) return;
      const current = settingsRef.current.laid;
      svg.attr("viewBox", [0, 0, width, height]);
      const padTop = 80;
      const padBottom = 28;
      const rowH = (height - padTop - padBottom) / current.length;
      const mid = width / 2;
      const duration = animate ? motionMs(400) : 0;

      const rows = g
        .selectAll<SVGGElement, Laid>("g.row")
        .data(current, (d) => d.name)
        .join((enter) => {
          const row = enter.append("g").attr("class", "row");
          row.append("path").attr("fill-opacity", 0.85);
          row
            .append("text")
            .attr("class", "name")
            .attr("fill", "#fff")
            .attr("font-size", 14)
            .attr("font-weight", 600)
            .attr("text-anchor", "middle")
            .attr("pointer-events", "none");
          row
            .append("text")
            .attr("class", "val")
            .attr("fill", "rgba(255,255,255,0.7)")
            .attr("font-size", 12)
            .attr("text-anchor", "middle")
            .attr("pointer-events", "none");
          row
            .append("text")
            .attr("class", "drop")
            .attr("fill", "rgba(244,114,182,0.85)")
            .attr("font-size", 11)
            .attr("text-anchor", "start")
            .attr("pointer-events", "none");
          return row;
        });

      rows
        .transition("funnel")
        .duration(duration)
        .attr("transform", (_, i) => `translate(0,${padTop + i * rowH})`);

      rows
        .select("path")
        .attr("fill", (d) => d.color)
        .on("pointerenter", (event, d) => {
          tipTitle.textContent = d.name;
          tipValue.textContent =
            d.rate === 100
              ? `${fmt(d.value)} · top of funnel`
              : `${fmt(d.value)} · ${d.rate}% of previous · drop ${fmt(d.drop)}`;
          tooltip.style.opacity = "1";
          placeTooltip(event);
        })
        .on("pointermove", (event) => placeTooltip(event))
        .on("pointerleave", hideTooltip)
        .transition("funnel")
        .duration(duration)
        .ease(d3.easeCubicOut)
        .attr("d", (d, i) => pathOf(d, i, width, rowH, current));

      rows
        .select("text.name")
        .attr("x", mid)
        .text((d) => d.name)
        .transition("funnel")
        .duration(duration)
        .attr("y", rowH / 2 - 4);

      rows
        .select("text.val")
        .attr("x", mid)
        .text((d) => `${fmt(d.value)} · ${d.rate}%`)
        .transition("funnel")
        .duration(duration)
        .attr("y", rowH / 2 + 14);

      rows
        .select("text.drop")
        .text((d, i) => {
          const lost = current[i + 1] ? d.value - current[i + 1].value : 0;
          return settingsRef.current.showDrop && lost > 0 ? `−${fmt(lost)}` : "";
        })
        .transition("funnel")
        .duration(duration)
        .attr("x", (d) => mid + (d.value / (current[0]?.value || 1)) * ((width - 112) / 2) + 12)
        .attr("y", rowH / 2 + 4);
    };

    drawRef.current = draw;
    draw(false);
    const ro = new ResizeObserver(() => draw(false));
    ro.observe(container);
    return () => {
      ro.disconnect();
      drawRef.current = () => {};
      svg.selectAll("*").remove();
    };
  }, []);

  useEffect(() => {
    settingsRef.current = { laid, showDrop };
    drawRef.current(true);
  }, [laid, showDrop]);

  const setRate = (index: number, value: number) => {
    setRates((current) => current.map((rate, i) => (i === index ? value : rate)));
  };

  const overall = laid[0]?.value ? (laid[laid.length - 1].value / laid[0].value) * 100 : 0;

  return (
    <div className="flex h-full min-h-0 w-full">
      <div ref={containerRef} className="relative min-h-0 min-w-0 flex-1 bg-[#0a0a0f]">
        <svg ref={svgRef} className="block h-full w-full" />
        <div
          ref={tooltipRef}
          className="pointer-events-none absolute z-10 min-w-[8rem] rounded-lg border border-white/10 bg-black/80 px-3 py-2 text-white opacity-0 shadow-lg backdrop-blur"
          role="tooltip"
          aria-live="polite"
        >
          <p ref={tipTitleRef} className="text-[10px] font-medium uppercase tracking-widest text-white/45" />
          <p ref={tipValueRef} className="mt-0.5 text-sm font-medium" />
        </div>
        <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
          <span className="inline-block h-2 w-2 rounded-full bg-orange-400" />
          D3.js · SVG · conversion funnel
        </div>
      </div>
      <ControlPanel
        visitors={visitors}
        rates={rates}
        laid={laid}
        overall={overall}
        showDrop={showDrop}
        onVisitors={setVisitors}
        onRate={setRate}
        onShowDrop={setShowDrop}
      />
    </div>
  );
}

function ControlPanel({
  visitors,
  rates,
  laid,
  overall,
  showDrop,
  onVisitors,
  onRate,
  onShowDrop,
}: {
  visitors: number;
  rates: number[];
  laid: Laid[];
  overall: number;
  showDrop: boolean;
  onVisitors: (value: number) => void;
  onRate: (index: number, value: number) => void;
  onShowDrop: (value: boolean) => void;
}) {
  return (
    <div role="region" aria-label="Live controls" className="relative z-10 flex h-full min-h-0 w-[min(22rem,40vw)] shrink-0 flex-col border-l border-white/10 bg-black/85 text-white backdrop-blur">
      <div className="shrink-0 border-b border-white/10 px-4 pb-3 pt-[4.75rem]">
        <p className="text-xs font-medium uppercase tracking-widest text-white/50">Live data</p>
        <p className="mt-1 text-[11px] text-white/40">Visitors and step rates — counts cascade</p>
      </div>
      <div className="min-h-0 flex-1 space-y-5 overflow-auto px-4 py-3">
        <section className="space-y-3">
          <Slider
            label="Visitors"
            value={visitors}
            min={2000}
            max={20000}
            step={100}
            display={fmt(visitors)}
            color={META[0].color}
            onChange={onVisitors}
          />
          {META.slice(1).map((step, index) => (
            <Slider
              key={step.name}
              label={`${step.name} rate`}
              value={rates[index]}
              min={5}
              max={95}
              step={1}
              display={`${rates[index]}%`}
              color={step.color}
              onChange={(value) => onRate(index, value)}
            />
          ))}
        </section>

        <label className="flex items-center justify-between gap-3 text-sm text-white/80">
          Drop-off labels
          <input
            type="checkbox"
            checked={showDrop}
            onChange={(event) => onShowDrop(event.target.checked)}
            className="h-4 w-4 accent-cyan-300"
          />
        </label>

        <section>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-widest text-white/50">Conversion</p>
          <dl className="grid grid-cols-[1fr_auto_auto] gap-x-3 gap-y-1.5 text-xs">
            {laid.map((step) => (
              <div key={step.name} className="contents">
                <dt className="text-white/50">{step.name}</dt>
                <dd className="text-right text-white/85">{fmt(step.value)}</dd>
                <dd className="text-right text-white/55">{step.rate}%</dd>
              </div>
            ))}
            <dt className="pt-1 font-medium text-white/70">Overall</dt>
            <dd className="pt-1 text-right font-medium text-white">{fmt(laid[laid.length - 1]?.value ?? 0)}</dd>
            <dd className="pt-1 text-right font-medium text-white">{overall.toFixed(1)}%</dd>
          </dl>
        </section>
      </div>
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  display,
  color,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  color: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-xs text-white/50">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: color }} />
          {label}
        </span>
        <span className="text-white/80">{display}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-1 w-full accent-cyan-300"
      />
    </label>
  );
}
