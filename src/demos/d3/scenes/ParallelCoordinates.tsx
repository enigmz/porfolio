"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import { motionMs } from "@/lib/motion";

const DIMS = ["latency", "cpu", "memory", "errors", "throughput"] as const;
type Dim = (typeof DIMS)[number];
type Row = { id: number } & Record<Dim, number>;
type ColorBy = "none" | Dim;

const LABELS: Record<Dim, string> = {
  latency: "Latency",
  cpu: "CPU",
  memory: "Memory",
  errors: "Errors",
  throughput: "Throughput",
};

const DOMAINS: Record<Dim, [number, number]> = {
  latency: [0, 100],
  cpu: [0, 100],
  memory: [0, 100],
  errors: [0, 40],
  throughput: [0, 100],
};

const ALL_ON = Object.fromEntries(DIMS.map((dim) => [dim, true])) as Record<Dim, boolean>;
const MARGIN = { top: 80, right: 28, bottom: 28, left: 28 };
const fmt = d3.format(".0f");

function generate(n: number, seed: number, stress: number): Row[] {
  const rand = d3.randomLcg(seed);
  const p = stress / 100;
  const rows: Row[] = [];
  for (let i = 0; i < n; i += 1) {
    const structured = rand() < p;
    const hot = rand() < 0.42;
    if (structured && hot) {
      rows.push({
        id: i,
        latency: 58 + rand() * 40,
        cpu: 62 + rand() * 36,
        memory: 48 + rand() * 48,
        errors: 15 + rand() * 25,
        throughput: 8 + rand() * 32,
      });
    } else if (structured) {
      rows.push({
        id: i,
        latency: 12 + rand() * 28,
        cpu: 8 + rand() * 32,
        memory: 12 + rand() * 38,
        errors: rand() * 7,
        throughput: 55 + rand() * 42,
      });
    } else {
      rows.push({
        id: i,
        latency: 20 + rand() * 80,
        cpu: 10 + rand() * 85,
        memory: 15 + rand() * 75,
        errors: rand() * 40,
        throughput: 20 + rand() * 80,
      });
    }
  }
  return rows;
}

function passes(row: Row, brushes: Map<Dim, [number, number] | null>, active: Dim[]) {
  for (const dim of active) {
    const range = brushes.get(dim);
    if (!range) continue;
    if (row[dim] < range[0] || row[dim] > range[1]) return false;
  }
  return true;
}

export default function ParallelCoordinates() {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const tipTitleRef = useRef<HTMLParagraphElement>(null);
  const tipValueRef = useRef<HTMLParagraphElement>(null);
  const [n, setN] = useState(90);
  const [seed, setSeed] = useState(1);
  const [stress, setStress] = useState(40);
  const [colorBy, setColorBy] = useState<ColorBy>("cpu");
  const [visible, setVisible] = useState(ALL_ON);
  const [passed, setPassed] = useState(90);
  const rows = useMemo(() => generate(n, seed, stress), [n, seed, stress]);
  const settingsRef = useRef({ rows, colorBy, visible });
  const passedRef = useRef(passed);
  const drawRef = useRef<(animate: boolean) => void>(() => {});
  const clearBrushesRef = useRef<() => void>(() => {});

  useEffect(() => {
    const container = containerRef.current;
    const svgEl = svgRef.current;
    const tooltip = tooltipRef.current;
    const tipTitle = tipTitleRef.current;
    const tipValue = tipValueRef.current;
    if (!container || !svgEl || !tooltip || !tipTitle || !tipValue) return;

    const svg = d3.select(svgEl);
    const linesG = svg.append("g");
    const axesG = svg.append("g");
    const x = d3.scalePoint<Dim>().padding(0.18);
    const y = new Map(DIMS.map((dim) => [dim, d3.scaleLinear().domain(DOMAINS[dim])]));
    const color = d3.scaleSequential(d3.interpolateTurbo);
    const brushes = new Map<Dim, [number, number] | null>();
    let restoring = false;
    let hovered: Row | null = null;

    const activeDims = () => {
      const next = DIMS.filter((dim) => settingsRef.current.visible[dim]);
      return next.length >= 2 ? next : [...DIMS];
    };

    const hideTooltip = () => {
      hovered = null;
      tooltip.style.opacity = "0";
      linesG.selectAll<SVGPathElement, Row>("path").attr("stroke-width", 1.15);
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

    const strokeOf = (row: Row) => {
      const dim = settingsRef.current.colorBy;
      if (dim === "none") return "#818cf8";
      color.domain(DOMAINS[dim]);
      return color(row[dim]);
    };

    const applyFilter = () => {
      const active = activeDims();
      let count = 0;
      linesG.selectAll<SVGPathElement, Row>("path").each(function (d) {
        const ok = passes(d, brushes, active);
        if (ok) count += 1;
        const faded = !ok;
        d3.select(this)
          .attr("stroke-opacity", faded ? 0.05 : hovered?.id === d.id ? 1 : 0.62)
          .attr("stroke", faded ? "rgba(255,255,255,0.25)" : strokeOf(d))
          .style("pointer-events", faded ? "none" : "stroke");
      });
      if (count !== passedRef.current) {
        passedRef.current = count;
        setPassed(count);
      }
    };

    const pathOf = (row: Row) =>
      d3.line<[number, number]>()(
        activeDims().map((dim) => [x(dim) ?? 0, y.get(dim)!(row[dim])]),
      );

    const draw = (animate: boolean) => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width < 8 || height < 8) return;
      const current = settingsRef.current.rows;
      const active = activeDims();
      svg.attr("viewBox", [0, 0, width, height]);
      x.domain(active).range([MARGIN.left + 8, width - MARGIN.right - 8]);
      for (const dim of DIMS) {
        y.get(dim)!.range([height - MARGIN.bottom, MARGIN.top]);
      }
      const duration = animate ? motionMs(400) : 0;

      const lines = linesG
        .selectAll<SVGPathElement, Row>("path")
        .data(current, (d) => d.id)
        .join((enter) =>
          enter
            .append("path")
            .attr("fill", "none")
            .attr("stroke-width", 1.15)
            .attr("stroke-linejoin", "round")
            .attr("d", pathOf),
        )
        .on("pointerenter", function (event, d) {
          hovered = d;
          linesG.selectAll<SVGPathElement, Row>("path").attr("stroke-width", 1.15);
          d3.select(this).attr("stroke-width", 2.4).raise();
          tipTitle.textContent = `Record ${d.id + 1}`;
          tipValue.textContent = DIMS.map((dim) => `${LABELS[dim]} ${fmt(d[dim])}`).join(" · ");
          tooltip.style.opacity = "1";
          placeTooltip(event);
          applyFilter();
        })
        .on("pointermove", (event) => placeTooltip(event))
        .on("pointerleave", hideTooltip);

      lines
        .transition("pc")
        .duration(duration)
        .ease(d3.easeCubicOut)
        .attr("d", pathOf);

      applyFilter();

      const axis = axesG
        .selectAll<SVGGElement, Dim>("g.axis")
        .data(active, (d) => d)
        .join((enter) => {
          const g = enter.append("g").attr("class", "axis");
          g.append("g").attr("class", "ticks");
          g.append("text")
            .attr("class", "label")
            .attr("text-anchor", "middle")
            .attr("fill", "#fff")
            .attr("font-size", 11);
          g.append("g").attr("class", "brush");
          return g;
        })
        .attr("transform", (d) => `translate(${x(d)},0)`);

      axis.select("text.label").attr("y", MARGIN.top - 18).text((d) => LABELS[d]);
      axis.select<SVGGElement>("g.ticks").each(function (dim) {
        const g = d3.select<SVGGElement, Dim>(this);
        g.call(d3.axisLeft(y.get(dim)!).ticks(5).tickSizeOuter(0));
        g.selectAll("text").attr("fill", "rgba(255,255,255,0.55)").attr("font-size", 10);
        g.selectAll("line").attr("stroke", "rgba(255,255,255,0.2)");
        g.select(".domain").attr("stroke", "rgba(255,255,255,0.3)");
      });

      axis.each(function (dim) {
        const scale = y.get(dim)!;
        const brush = d3
          .brushY()
          .extent([
            [-14, MARGIN.top],
            [14, height - MARGIN.bottom],
          ])
          .on("start brush end", (event) => {
            if (restoring) return;
            if (!event.selection) {
              brushes.set(dim, null);
            } else {
              const [a, b] = event.selection as [number, number];
              const v0 = scale.invert(a);
              const v1 = scale.invert(b);
              brushes.set(dim, [Math.min(v0, v1), Math.max(v0, v1)]);
            }
            applyFilter();
          });
        const brushG = d3.select(this).select<SVGGElement>("g.brush");
        brushG.call(brush);
        restoring = true;
        const range = brushes.get(dim) ?? null;
        brushG.call(brush.move, range ? [scale(range[1]), scale(range[0])] : null);
        restoring = false;
      });
      svg.selectAll(".selection").attr("fill", "#22d3ee").attr("fill-opacity", 0.22);
    };

    clearBrushesRef.current = () => {
      for (const dim of DIMS) brushes.set(dim, null);
      hideTooltip();
      draw(false);
    };

    drawRef.current = draw;
    draw(false);
    const ro = new ResizeObserver(() => draw(false));
    ro.observe(container);
    return () => {
      ro.disconnect();
      drawRef.current = () => {};
      clearBrushesRef.current = () => {};
      svg.selectAll("*").remove();
    };
  }, []);

  useEffect(() => {
    settingsRef.current = { rows, colorBy, visible };
    drawRef.current(true);
  }, [rows, colorBy, visible]);

  const setDimOn = (dim: Dim, on: boolean) => {
    setVisible((current) => {
      const next = { ...current, [dim]: on };
      const count = DIMS.filter((key) => next[key]).length;
      return count < 2 ? current : next;
    });
  };

  return (
    <div className="flex h-full min-h-0 w-full">
      <div ref={containerRef} className="relative min-h-0 min-w-0 flex-1 bg-[#0a0a0f]">
        <svg ref={svgRef} className="block h-full w-full" />
        <div
          ref={tooltipRef}
          className="pointer-events-none absolute z-10 max-w-[16rem] rounded-lg border border-white/10 bg-black/80 px-3 py-2 text-white opacity-0 shadow-lg backdrop-blur"
          role="tooltip"
          aria-live="polite"
        >
          <p ref={tipTitleRef} className="text-[10px] font-medium uppercase tracking-widest text-white/45" />
          <p ref={tipValueRef} className="mt-0.5 text-sm font-medium leading-snug" />
        </div>
        <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
          <span className="inline-block h-2 w-2 rounded-full bg-orange-400" />
          D3.js · SVG · brush any axis to filter
        </div>
      </div>
      <ControlPanel
        n={n}
        stress={stress}
        colorBy={colorBy}
        visible={visible}
        passed={passed}
        onN={setN}
        onStress={setStress}
        onColorBy={setColorBy}
        onDim={setDimOn}
        onResample={() => setSeed((value) => value + 1)}
        onClear={() => clearBrushesRef.current()}
      />
    </div>
  );
}

function ControlPanel({
  n,
  stress,
  colorBy,
  visible,
  passed,
  onN,
  onStress,
  onColorBy,
  onDim,
  onResample,
  onClear,
}: {
  n: number;
  stress: number;
  colorBy: ColorBy;
  visible: Record<Dim, boolean>;
  passed: number;
  onN: (value: number) => void;
  onStress: (value: number) => void;
  onColorBy: (value: ColorBy) => void;
  onDim: (dim: Dim, on: boolean) => void;
  onResample: () => void;
  onClear: () => void;
}) {
  const axisCount = DIMS.filter((dim) => visible[dim]).length;
  return (
    <div role="region" aria-label="Live controls" className="relative z-10 flex h-full min-h-0 w-[min(22rem,40vw)] shrink-0 flex-col border-l border-white/10 bg-black/85 text-white backdrop-blur">
      <div className="shrink-0 border-b border-white/10 px-4 pb-3 pt-[4.75rem]">
        <p className="text-xs font-medium uppercase tracking-widest text-white/50">Live data</p>
        <p className="mt-1 text-[11px] text-white/40">Brush an axis — passing lines stay bright</p>
      </div>
      <div className="min-h-0 flex-1 space-y-5 overflow-auto px-4 py-3">
        <section className="space-y-3">
          <Slider label="Records" value={n} min={30} max={180} step={10} display={`${n}`} onChange={onN} />
          <Slider
            label="Structure"
            value={stress}
            min={0}
            max={100}
            step={5}
            display={`${stress}%`}
            onChange={onStress}
          />
        </section>

        <label className="block">
          <span className="text-xs text-white/50">Color by</span>
          <select
            value={colorBy}
            onChange={(event) => onColorBy(event.target.value as ColorBy)}
            className="mt-1 w-full rounded-md border border-white/10 bg-black/60 px-2 py-1.5 text-xs text-white"
          >
            <option value="none">Uniform</option>
            {DIMS.map((dim) => (
              <option key={dim} value={dim}>
                {LABELS[dim]}
              </option>
            ))}
          </select>
        </label>

        <section>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-widest text-white/50">Axes</p>
          <div className="space-y-1.5">
            {DIMS.map((dim) => (
              <label key={dim} className="flex items-center justify-between gap-3 text-sm text-white/80">
                {LABELS[dim]}
                <input
                  type="checkbox"
                  checked={visible[dim]}
                  disabled={visible[dim] && axisCount <= 2}
                  onChange={(event) => onDim(dim, event.target.checked)}
                  className="h-4 w-4 accent-cyan-300"
                />
              </label>
            ))}
          </div>
        </section>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onResample}
            className="flex-1 rounded-md border border-white/10 bg-white/5 px-2 py-1.5 text-xs text-white/85 hover:bg-white/10"
          >
            Resample
          </button>
          <button
            type="button"
            onClick={onClear}
            className="flex-1 rounded-md border border-white/10 bg-white/5 px-2 py-1.5 text-xs text-white/85 hover:bg-white/10"
          >
            Clear brushes
          </button>
        </div>

        <section>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-widest text-white/50">Result</p>
          <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-xs">
            <dt className="text-white/50">Records</dt>
            <dd className="text-right text-white/85">{n}</dd>
            <dt className="text-white/50">Passing</dt>
            <dd className="text-right text-white/85">{passed}</dd>
            <dt className="text-white/50">Axes</dt>
            <dd className="text-right text-white/85">{axisCount}</dd>
            <dt className="pt-1 font-medium text-white/70">Kept</dt>
            <dd className="pt-1 text-right font-medium text-white">
              {n ? `${Math.round((passed / n) * 100)}%` : "0%"}
            </dd>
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
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-xs text-white/50">
        {label}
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
