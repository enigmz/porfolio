"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import { motionMs } from "@/lib/motion";

type Kind = "start" | "up" | "down" | "total";
type Step = { name: string; delta: number; kind: Kind };
type Laid = Step & { y0: number; y1: number };

const MARGIN = { top: 80, right: 16, bottom: 36, left: 40 };

const INITIAL: Step[] = [
  { name: "Start", delta: 120, kind: "start" },
  { name: "New", delta: 48, kind: "up" },
  { name: "Expansion", delta: 22, kind: "up" },
  { name: "Churn", delta: -31, kind: "down" },
  { name: "Refunds", delta: -12, kind: "down" },
  { name: "End", delta: 0, kind: "total" },
];

function layout(steps: Step[]): Laid[] {
  let running = 0;
  return steps.map((step) => {
    if (step.kind === "start") {
      running = step.delta;
      return { ...step, y0: 0, y1: step.delta };
    }
    if (step.kind === "total") {
      return { ...step, y0: 0, y1: running, delta: running };
    }
    const y0 = running;
    running += step.delta;
    return { ...step, y0, y1: running };
  });
}

function fill(d: Laid) {
  if (d.kind === "down") return "#f472b6";
  if (d.kind === "up") return "#34d399";
  return "#6366f1";
}

function labelOf(d: Laid) {
  if (d.kind === "down") return `${d.delta}`;
  if (d.kind === "total") return `${d.y1}`;
  return `+${d.delta}`;
}

export default function Waterfall() {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const tipTitleRef = useRef<HTMLParagraphElement>(null);
  const tipValueRef = useRef<HTMLParagraphElement>(null);
  const [steps, setSteps] = useState(INITIAL);
  const [connectorsOn, setConnectorsOn] = useState(true);
  const laid = useMemo(() => layout(steps), [steps]);
  const settingsRef = useRef({ laid, connectorsOn });
  const drawRef = useRef<(animate: boolean) => void>(() => {});

  useEffect(() => {
    const container = containerRef.current;
    const svgEl = svgRef.current;
    const tooltip = tooltipRef.current;
    const tipTitle = tipTitleRef.current;
    const tipValue = tipValueRef.current;
    if (!container || !svgEl || !tooltip || !tipTitle || !tipValue) return;

    const svg = d3.select(svgEl);
    const connectors = svg.append("g");
    const bars = svg.append("g");
    const labels = svg.append("g");
    const gx = svg.append("g");
    const gy = svg.append("g");
    const x = d3.scaleBand<string>().padding(0.28);
    const y = d3.scaleLinear();

    const styleAxis = (g: d3.Selection<SVGGElement, unknown, null, undefined>) => {
      g.selectAll("text").attr("fill", "rgba(255,255,255,0.55)").attr("font-size", 11);
      g.selectAll("line").attr("stroke", "rgba(255,255,255,0.12)");
      g.select(".domain").attr("stroke", "rgba(255,255,255,0.15)");
    };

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

    const draw = (animate: boolean) => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width < 8 || height < 8) return;
      const current = settingsRef.current.laid;
      svg.attr("viewBox", [0, 0, width, height]);
      x.domain(current.map((d) => d.name)).range([MARGIN.left, width - MARGIN.right]);
      const lo = d3.min(current, (d) => Math.min(d.y0, d.y1)) ?? 0;
      const hi = d3.max(current, (d) => Math.max(d.y0, d.y1)) ?? 1;
      y.domain([Math.min(0, lo), hi * 1.08]).range([height - MARGIN.bottom, MARGIN.top]);
      const duration = animate ? motionMs(400) : 0;

      bars
        .selectAll<SVGRectElement, Laid>("rect")
        .data(current, (d) => d.name)
        .join((enter) =>
          enter
            .append("rect")
            .attr("rx", 4)
            .attr("y", y(0))
            .attr("height", 0),
        )
        .attr("fill", fill)
        .on("pointerenter", (event, d) => {
          tipTitle.textContent = d.name;
          const running = d.kind === "total" || d.kind === "start" ? d.y1 : d.y1;
          tipValue.textContent =
            d.kind === "total"
              ? `Total ${d.y1}`
              : `${labelOf(d)} · running ${running}`;
          tooltip.style.opacity = "1";
          placeTooltip(event);
        })
        .on("pointermove", (event) => placeTooltip(event))
        .on("pointerleave", hideTooltip)
        .transition("bars")
        .duration(duration)
        .ease(d3.easeCubicOut)
        .attr("x", (d) => x(d.name) ?? 0)
        .attr("width", x.bandwidth())
        .attr("y", (d) => y(Math.max(d.y0, d.y1)))
        .attr("height", (d) => Math.max(0, Math.abs(y(d.y0) - y(d.y1))));

      labels
        .selectAll<SVGTextElement, Laid>("text")
        .data(current, (d) => d.name)
        .join("text")
        .attr("text-anchor", "middle")
        .attr("fill", "#fff")
        .attr("font-size", 11)
        .attr("pointer-events", "none")
        .text(labelOf)
        .transition("bars")
        .duration(duration)
        .attr("x", (d) => (x(d.name) ?? 0) + x.bandwidth() / 2)
        .attr("y", (d) => y(Math.max(d.y0, d.y1)) - 6);

      connectors
        .selectAll<SVGLineElement, Laid>("line")
        .data(settingsRef.current.connectorsOn ? current.slice(0, -1) : [], (d) => d.name)
        .join(
          (enter) =>
            enter
              .append("line")
              .attr("stroke", "rgba(255,255,255,0.35)")
              .attr("stroke-dasharray", "3 3"),
          (update) => update,
          (exit) => exit.remove(),
        )
        .transition("bars")
        .duration(duration)
        .attr("x1", (d) => (x(d.name) ?? 0) + x.bandwidth())
        .attr("x2", (_, i) => x(current[i + 1]?.name) ?? 0)
        .attr("y1", (d) => y(d.y1))
        .attr("y2", (d) => y(d.y1));

      gx.attr("transform", `translate(0,${height - MARGIN.bottom})`)
        .call(d3.axisBottom(x).tickSizeOuter(0))
        .call(styleAxis);
      gy.attr("transform", `translate(${MARGIN.left},0)`)
        .call(d3.axisLeft(y).ticks(5).tickSizeOuter(0))
        .call(styleAxis);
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
    settingsRef.current = { laid, connectorsOn };
    drawRef.current(true);
  }, [laid, connectorsOn]);

  const setDelta = (name: string, raw: number) => {
    setSteps((current) =>
      current.map((step) => {
        if (step.name !== name) return step;
        if (step.kind === "down") return { ...step, delta: -Math.abs(raw) };
        if (step.kind === "total") return step;
        return { ...step, delta: Math.max(0, raw) };
      }),
    );
  };

  const end = laid.find((step) => step.kind === "total")?.y1 ?? 0;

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
          D3.js · SVG · start → movements → total
        </div>
      </div>
      <ControlPanel
        steps={steps}
        end={end}
        connectorsOn={connectorsOn}
        onDelta={setDelta}
        onConnectors={setConnectorsOn}
      />
    </div>
  );
}

function ControlPanel({
  steps,
  end,
  connectorsOn,
  onDelta,
  onConnectors,
}: {
  steps: Step[];
  end: number;
  connectorsOn: boolean;
  onDelta: (name: string, value: number) => void;
  onConnectors: (value: boolean) => void;
}) {
  const editable = steps.filter((step) => step.kind !== "total");
  return (
    <div role="region" aria-label="Live controls" className="relative z-10 flex h-full min-h-0 w-[min(22rem,40vw)] shrink-0 flex-col border-l border-white/10 bg-black/85 text-white backdrop-blur">
      <div className="shrink-0 border-b border-white/10 px-4 pb-3 pt-[4.75rem]">
        <p className="text-xs font-medium uppercase tracking-widest text-white/50">Live data</p>
        <p className="mt-1 text-[11px] text-white/40">Edit a step — End is computed</p>
      </div>
      <div className="min-h-0 flex-1 space-y-5 overflow-auto px-4 py-3">
        <section className="space-y-3">
          {editable.map((step) => (
            <Slider
              key={step.name}
              label={step.name}
              value={Math.abs(step.delta)}
              min={step.kind === "start" ? 20 : 0}
              max={step.kind === "start" ? 200 : 80}
              tone={step.kind === "down" ? "down" : step.kind === "up" ? "up" : "base"}
              onChange={(value) => onDelta(step.name, value)}
            />
          ))}
        </section>

        <label className="flex items-center justify-between gap-3 text-sm text-white/80">
          Connectors
          <input
            type="checkbox"
            checked={connectorsOn}
            onChange={(event) => onConnectors(event.target.checked)}
            className="h-4 w-4 accent-cyan-300"
          />
        </label>

        <section>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-widest text-white/50">Result</p>
          <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-xs">
            {editable.map((step) => (
              <div key={step.name} className="contents">
                <dt className="text-white/50">{step.name}</dt>
                <dd className="text-right text-white/85">
                  {step.kind === "down" ? step.delta : step.kind === "start" ? step.delta : `+${step.delta}`}
                </dd>
              </div>
            ))}
            <dt className="pt-1 font-medium text-white/70">End</dt>
            <dd className="pt-1 text-right font-medium text-white">{end}</dd>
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
  tone,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  tone: "up" | "down" | "base";
  onChange: (value: number) => void;
}) {
  const dot = tone === "down" ? "#f472b6" : tone === "up" ? "#34d399" : "#6366f1";
  return (
    <label className="block">
      <span className="flex items-center justify-between text-xs text-white/50">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: dot }} />
          {label}
        </span>
        <span className="text-white/80">{tone === "down" ? `-${value}` : value}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-1 w-full accent-cyan-300"
      />
    </label>
  );
}
