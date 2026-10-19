"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import * as d3 from "d3";

type Point = { t: number; v: number };
type Curve = "monotone" | "linear" | "step";
type SeriesConfig = {
  id: string;
  name: string;
  color: string;
  visible: boolean;
  level: number;
  volatility: number;
};
type Series = SeriesConfig & { values: Point[] };

const MARGIN = { top: 80, right: 24, bottom: 36, left: 44 };
const DAY_MS = 86_400_000;
const CURVES: Record<Curve, d3.CurveFactory> = {
  monotone: d3.curveMonotoneX,
  linear: d3.curveLinear,
  step: d3.curveStepAfter,
};
const INITIAL: SeriesConfig[] = [
  { id: "revenue", name: "revenue", color: "#6366f1", visible: true, level: 42, volatility: 10 },
  { id: "sessions", name: "sessions", color: "#22d3ee", visible: true, level: 55, volatility: 10 },
  { id: "signups", name: "signups", color: "#f472b6", visible: true, level: 36, volatility: 9 },
  { id: "errors", name: "errors", color: "#f59e0b", visible: true, level: 24, volatility: 8 },
];

function generateSeries(configs: SeriesConfig[], days: number, seed: number): Series[] {
  const start = Date.now() - days * DAY_MS;
  return configs.map((config, seriesIndex) => {
    let value = config.level;
    const values: Point[] = [];
    for (let i = 0; i <= days; i += 1) {
      const unit = d3.randomLcg(seed * 17.13 + seriesIndex * 101 + i * 3.17)();
      value = Math.max(5, Math.min(95, value + (unit - 0.5) * config.volatility));
      values.push({ t: start + i * DAY_MS, v: value });
    }
    return { ...config, values };
  });
}

const fmtDay = d3.timeFormat("%b %d, %Y");
const fmtNum = (n: number) => n.toFixed(0);

export default function MultiLine() {
  const reactId = useId().replace(/:/g, "");
  const clipId = `ml-clip-${reactId}`;
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const tipDateRef = useRef<HTMLParagraphElement>(null);
  const tipRowsRef = useRef<HTMLDivElement>(null);
  const [configs, setConfigs] = useState(INITIAL);
  const [days, setDays] = useState(90);
  const [curve, setCurve] = useState<Curve>("monotone");
  const [seed, setSeed] = useState(1);
  const series = useMemo(() => generateSeries(configs, days, seed), [configs, days, seed]);
  const seriesRef = useRef(series);
  const curveRef = useRef(curve);
  const drawRef = useRef<() => void>(() => {});
  const resetZoomRef = useRef<() => void>(() => {});
  seriesRef.current = series;
  curveRef.current = curve;

  useEffect(() => {
    const container = containerRef.current;
    const svgEl = svgRef.current;
    const tooltip = tooltipRef.current;
    const tipDate = tipDateRef.current;
    const tipRows = tipRowsRef.current;
    if (!container || !svgEl || !tooltip || !tipDate || !tipRows) return;

    const x = d3.scaleTime();
    const y = d3.scaleLinear().domain([0, 100]);
    const bisect = d3.bisector<Point, number>((d) => d.t).center;
    const svg = d3.select(svgEl);
    svg.append("defs").append("clipPath").attr("id", clipId).append("rect");
    const plot = svg.append("g").attr("clip-path", `url(#${clipId})`);
    const linesG = plot.append("g");
    const gx = svg.append("g");
    const gy = svg.append("g");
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

    const visibleSeries = () => seriesRef.current.filter((item) => item.visible);

    const hideTooltip = () => {
      focus.style("opacity", 0);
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

    const redraw = () => {
      const zx = transform.rescaleX(x);
      const line = d3
        .line<Point>()
        .x((d) => zx(d.t))
        .y((d) => y(d.v))
        .curve(CURVES[curveRef.current]);

      linesG
        .selectAll<SVGPathElement, Series>("path")
        .data(visibleSeries(), (d) => d.id)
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

    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 10])
      .on("zoom", (event) => {
        transform = event.transform;
        redraw();
      });

    const draw = () => {
      width = container.clientWidth;
      height = container.clientHeight;
      if (width < 8 || height < 8) return;
      const current = seriesRef.current;
      const start = current[0]?.values[0]?.t ?? Date.now() - 90 * DAY_MS;
      const end = current[0]?.values.at(-1)?.t ?? Date.now();
      svg.attr("viewBox", [0, 0, width, height]);
      x.domain([start, end]).range([MARGIN.left, width - MARGIN.right]);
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
      redraw();
    };

    const onMove = (event: PointerEvent) => {
      const [px] = d3.pointer(event, svgEl);
      if (px < MARGIN.left || px > width - MARGIN.right) {
        hideTooltip();
        return;
      }
      const zx = transform.rescaleX(x);
      const time = zx.invert(px);
      const active = visibleSeries();
      if (active.length === 0) {
        hideTooltip();
        return;
      }
      const index = bisect(active[0].values, time.getTime());
      const at = active[0].values[index];
      if (!at) {
        hideTooltip();
        return;
      }
      const xPos = zx(at.t);
      focus.style("opacity", 1);
      focusLine.attr("x1", xPos).attr("x2", xPos);
      focus
        .selectAll<SVGCircleElement, Series>("circle.pt")
        .data(active, (d) => d.id)
        .join("circle")
        .attr("class", "pt")
        .attr("r", 4)
        .attr("stroke", "#0a0a0f")
        .attr("stroke-width", 1.5)
        .attr("fill", (d) => d.color)
        .attr("cx", xPos)
        .attr("cy", (d) => y(d.values[index]?.v ?? 0));

      tipDate.textContent = fmtDay(new Date(at.t));
      tipRows.replaceChildren(
        ...active.map((item) => {
          const row = document.createElement("p");
          row.className = "mt-1 flex items-center justify-between gap-6 text-xs";
          const label = document.createElement("span");
          label.className = "flex items-center gap-1.5 text-white/60";
          const dot = document.createElement("span");
          dot.className = "h-2 w-2 rounded-full";
          dot.style.background = item.color;
          label.append(dot, item.name);
          const value = document.createElement("span");
          value.className = "font-medium text-white";
          value.textContent = fmtNum(item.values[index]?.v ?? 0);
          row.append(label, value);
          return row;
        }),
      );
      tooltip.style.opacity = "1";
      placeTooltip(event);
    };

    svgEl.addEventListener("pointermove", onMove);
    svgEl.addEventListener("pointerleave", hideTooltip);

    drawRef.current = draw;
    resetZoomRef.current = () => {
      transform = d3.zoomIdentity;
      svg.transition().duration(280).call(zoom.transform, d3.zoomIdentity);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(container);
    return () => {
      svgEl.removeEventListener("pointermove", onMove);
      svgEl.removeEventListener("pointerleave", hideTooltip);
      ro.disconnect();
      svg.on(".zoom", null);
      svg.selectAll("*").remove();
    };
  }, [clipId]);

  useEffect(() => {
    drawRef.current();
  }, [series, curve]);

  useEffect(() => {
    resetZoomRef.current();
  }, [days]);

  const patch = (id: string, next: Partial<SeriesConfig>) => {
    setConfigs((current) => current.map((item) => (item.id === id ? { ...item, ...next } : item)));
  };

  return (
    <div className="flex h-full min-h-0 w-full">
      <div ref={containerRef} className="relative min-h-0 min-w-0 flex-1 bg-[#0a0a0f]">
        <svg ref={svgRef} className="block h-full w-full" />
        <div
          ref={tooltipRef}
          className="pointer-events-none absolute z-10 min-w-[11rem] rounded-lg border border-white/10 bg-black/80 px-3 py-2 text-white opacity-0 shadow-lg backdrop-blur"
          role="tooltip"
          aria-live="polite"
        >
          <p
            ref={tipDateRef}
            className="text-[10px] font-medium uppercase tracking-widest text-white/45"
          />
          <div ref={tipRowsRef} />
        </div>
        <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
          <span className="inline-block h-2 w-2 rounded-full bg-orange-400" />
          D3.js · SVG · scroll to zoom
        </div>
      </div>
      <ControlPanel
        configs={series}
        days={days}
        curve={curve}
        onDays={setDays}
        onCurve={setCurve}
        onPatch={patch}
        onResample={() => setSeed((value) => value + 1)}
        onResetZoom={() => resetZoomRef.current()}
      />
    </div>
  );
}

function ControlPanel({
  configs,
  days,
  curve,
  onDays,
  onCurve,
  onPatch,
  onResample,
  onResetZoom,
}: {
  configs: Series[];
  days: number;
  curve: Curve;
  onDays: (value: number) => void;
  onCurve: (value: Curve) => void;
  onPatch: (id: string, next: Partial<SeriesConfig>) => void;
  onResample: () => void;
  onResetZoom: () => void;
}) {
  return (
    <div role="region" aria-label="Live controls" className="relative z-10 flex h-full min-h-0 w-[min(22rem,40vw)] shrink-0 flex-col border-l border-white/10 bg-black/85 text-white backdrop-blur">
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-white/10 px-4 pb-3 pt-[4.75rem]">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-white/50">Controls</p>
          <p className="mt-1 text-[11px] text-white/40">Toggle series, reshape walks, zoom</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onResetZoom}
            className="rounded-md border border-white/10 px-2.5 py-1 text-xs text-white/70 hover:bg-white/10"
          >
            Reset zoom
          </button>
          <button
            type="button"
            onClick={onResample}
            className="rounded-md border border-white/10 px-2.5 py-1 text-xs text-white/70 hover:bg-white/10"
          >
            Resample
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1 space-y-5 overflow-auto px-4 py-3">
        <section>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-widest text-white/50">Range</p>
          <div className="flex gap-2">
            {[30, 90, 180].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => onDays(value)}
                className={`rounded-full border px-3 py-1 text-xs ${
                  days === value
                    ? "border-white/30 bg-white/15 text-white"
                    : "border-white/10 bg-black/40 text-white/60"
                }`}
              >
                {value}d
              </button>
            ))}
          </div>
        </section>

        <section>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-widest text-white/50">Curve</p>
          <div className="flex gap-2">
            {(
              [
                ["monotone", "Monotone"],
                ["linear", "Linear"],
                ["step", "Step"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => onCurve(id)}
                className={`rounded-full border px-3 py-1 text-xs ${
                  curve === id
                    ? "border-white/30 bg-white/15 text-white"
                    : "border-white/10 bg-black/40 text-white/60"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <p className="text-[11px] font-medium uppercase tracking-widest text-white/50">Series</p>
          {configs.map((item) => {
            const last = item.values.at(-1)?.v ?? 0;
            const prev = item.values.at(-2)?.v ?? last;
            const delta = last - prev;
            return (
              <div key={item.id} className="space-y-2">
                <button
                  type="button"
                  onClick={() => onPatch(item.id, { visible: !item.visible })}
                  className="flex w-full items-center justify-between gap-2 text-left"
                  style={{ opacity: item.visible ? 1 : 0.4 }}
                >
                  <span className="flex items-center gap-1.5 text-xs font-medium text-white/80">
                    <span className="h-2 w-2 rounded-full" style={{ background: item.color }} />
                    {item.name}
                  </span>
                  <span className="text-xs text-white/60">
                    {fmtNum(last)}{" "}
                    <span className={delta >= 0 ? "text-emerald-300" : "text-rose-300"}>
                      {delta >= 0 ? "+" : ""}
                      {fmtNum(delta)}
                    </span>
                  </span>
                </button>
                <Slider
                  label="Level"
                  value={item.level}
                  min={10}
                  max={80}
                  onChange={(level) => onPatch(item.id, { level })}
                />
                <Slider
                  label="Volatility"
                  value={item.volatility}
                  min={2}
                  max={20}
                  onChange={(volatility) => onPatch(item.id, { volatility })}
                />
              </div>
            );
          })}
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
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-xs text-white/50">
        {label}
        <span className="text-white/80">{value}</span>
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
