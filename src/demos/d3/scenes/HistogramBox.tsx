"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import { motionMs } from "@/lib/motion";

type Dist = "normal" | "uniform" | "bimodal" | "skewed";
type TooltipKind = "bin" | "whisker" | "iqr" | "median" | "outlier";

const MARGIN = { top: 80, right: 28, bottom: 36, left: 40 };
const BOX_W = 56;
const DISTS: { id: Dist; label: string }[] = [
  { id: "normal", label: "Normal" },
  { id: "uniform", label: "Uniform" },
  { id: "bimodal", label: "Bimodal" },
  { id: "skewed", label: "Skewed" },
];

function clamp(n: number) {
  return Math.max(0, Math.min(100, n));
}

function generateSamples(count: number, dist: Dist, mean: number, sigma: number, seed: number) {
  return d3.range(count).map((i) => {
    if (dist === "uniform") {
      const half = Math.max(4, sigma * 1.8);
      const u = d3.randomLcg(i * 12.9898 + seed * 0.17 + 0.1)();
      return clamp(mean - half + u * half * 2);
    }
    if (dist === "bimodal") {
      const left = i % 2 === 0;
      const sample = d3.randomNormal.source(d3.randomLcg(i * 3.317 + seed))(
        left ? mean - sigma * 1.35 : mean + sigma * 1.35,
        Math.max(3, sigma * 0.5),
      );
      return clamp(sample());
    }
    if (dist === "skewed") {
      const sample = d3.randomLogNormal.source(d3.randomLcg(i * 5.211 + seed))(0, 0.55);
      return clamp(mean - sigma + sample() * sigma * 0.75);
    }
    const sample = d3.randomNormal.source(d3.randomLcg(i * 7.124 + seed))(mean, sigma);
    return clamp(sample());
  });
}

function summarize(samples: number[]) {
  const sorted = samples.slice().sort(d3.ascending);
  const q1 = d3.quantile(sorted, 0.25) ?? 0;
  const q2 = d3.quantile(sorted, 0.5) ?? 0;
  const q3 = d3.quantile(sorted, 0.75) ?? 0;
  const iqr = q3 - q1;
  const whiskerLo = Math.max(d3.min(sorted) ?? 0, q1 - 1.5 * iqr);
  const whiskerHi = Math.min(d3.max(sorted) ?? 100, q3 + 1.5 * iqr);
  const outliers = sorted.filter((value) => value < whiskerLo || value > whiskerHi);
  return {
    n: samples.length,
    mean: d3.mean(samples) ?? 0,
    median: q2,
    q1,
    q3,
    iqr,
    whiskerLo,
    whiskerHi,
    outliers,
  };
}

const fmt = (n: number) => n.toFixed(1);

export default function HistogramBox() {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const tipTitleRef = useRef<HTMLParagraphElement>(null);
  const tipValueRef = useRef<HTMLParagraphElement>(null);
  const [dist, setDist] = useState<Dist>("normal");
  const [mean, setMean] = useState(52);
  const [sigma, setSigma] = useState(12);
  const [count, setCount] = useState(240);
  const [binsCount, setBinsCount] = useState(18);
  const [seed, setSeed] = useState(1);
  const samples = useMemo(
    () => generateSamples(count, dist, mean, sigma, seed),
    [count, dist, mean, sigma, seed],
  );
  const stats = useMemo(() => summarize(samples), [samples]);
  const samplesRef = useRef(samples);
  const binsCountRef = useRef(binsCount);
  const statsRef = useRef(stats);
  const drawRef = useRef<(animate: boolean) => void>(() => {});
  samplesRef.current = samples;
  binsCountRef.current = binsCount;
  statsRef.current = stats;

  useEffect(() => {
    const container = containerRef.current;
    const svgEl = svgRef.current;
    const tooltip = tooltipRef.current;
    const tipTitle = tipTitleRef.current;
    const tipValue = tipValueRef.current;
    if (!container || !svgEl || !tooltip || !tipTitle || !tipValue) return;

    const svg = d3.select(svgEl);
    const hist = svg.append("g");
    const box = svg.append("g");
    const gx = svg.append("g");
    const gy = svg.append("g");
    const x = d3.scaleLinear().domain([0, 100]);
    const y = d3.scaleLinear();
    const yBox = d3.scaleLinear().domain([0, 100]);

    const styleAxis = (g: d3.Selection<SVGGElement, unknown, null, undefined>) => {
      g.selectAll("text").attr("fill", "rgba(255,255,255,0.55)").attr("font-size", 10);
      g.selectAll("line").attr("stroke", "rgba(255,255,255,0.12)");
      g.select(".domain").attr("stroke", "rgba(255,255,255,0.15)");
    };

    const hideTooltip = () => {
      tooltip.style.opacity = "0";
      tipTitle.textContent = "";
      tipValue.textContent = "";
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

    const showTooltip = (event: PointerEvent, kind: TooltipKind, value: string) => {
      const titles: Record<TooltipKind, string> = {
        bin: "Bin",
        whisker: "Whisker",
        iqr: "IQR",
        median: "Median",
        outlier: "Outlier",
      };
      tipTitle.textContent = titles[kind];
      tipValue.textContent = value;
      tooltip.style.opacity = "1";
      placeTooltip(event);
    };

    const hideIfLeftChart = (event: PointerEvent) => {
      const next = event.relatedTarget as Node | null;
      if (next && (hist.node()?.contains(next) || box.node()?.contains(next))) return;
      hideTooltip();
    };

    const draw = (animate: boolean) => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width < 8 || height < 8) return;
      const current = samplesRef.current;
      const summary = statsRef.current;
      const bins = d3.bin().domain([0, 100]).thresholds(binsCountRef.current)(current);
      svg.attr("viewBox", [0, 0, width, height]);

      const histRight = width - MARGIN.right - BOX_W - 24;
      x.range([MARGIN.left, histRight]);
      y.domain([0, d3.max(bins, (d) => d.length) ?? 1]).range([height - MARGIN.bottom, MARGIN.top]);
      yBox.range([height - MARGIN.bottom, MARGIN.top]);
      const duration = animate ? motionMs(400) : 0;
      const boxX = histRight + 28;

      hist
        .selectAll<SVGRectElement, d3.Bin<number, number>>("rect")
        .data(bins, (d) => `${d.x0}-${d.x1}`)
        .join((enter) =>
          enter
            .append("rect")
            .attr("rx", 3)
            .attr("fill", "#6366f1")
            .attr("fill-opacity", 0.82)
            .attr("y", y(0))
            .attr("height", 0),
        )
        .on("pointerenter", function (event, d) {
          d3.select(this).attr("fill-opacity", 1);
          showTooltip(event, "bin", `${fmt(d.x0 ?? 0)} – ${fmt(d.x1 ?? 0)} · ${d.length} samples`);
        })
        .on("pointermove", (event) => placeTooltip(event))
        .on("pointerleave", function (event) {
          d3.select(this).attr("fill-opacity", 0.82);
          hideIfLeftChart(event);
        })
        .transition("bars")
        .duration(duration)
        .ease(d3.easeCubicOut)
        .attr("x", (d) => x(d.x0 ?? 0) + 1)
        .attr("width", (d) => Math.max(0, x(d.x1 ?? 0) - x(d.x0 ?? 0) - 2))
        .attr("y", (d) => y(d.length))
        .attr("height", (d) => y(0) - y(d.length));

      box
        .selectAll("line.whisker")
        .data([summary])
        .join("line")
        .attr("class", "whisker")
        .attr("stroke", "rgba(255,255,255,0.5)")
        .on("pointerenter", (event) =>
          showTooltip(event, "whisker", `${fmt(summary.whiskerLo)} – ${fmt(summary.whiskerHi)}`),
        )
        .on("pointermove", (event) => placeTooltip(event))
        .on("pointerleave", hideIfLeftChart)
        .transition("box")
        .duration(duration)
        .attr("x1", boxX + BOX_W / 2)
        .attr("x2", boxX + BOX_W / 2)
        .attr("y1", yBox(summary.whiskerLo))
        .attr("y2", yBox(summary.whiskerHi));

      box
        .selectAll("rect.iqr")
        .data([summary])
        .join("rect")
        .attr("class", "iqr")
        .attr("fill", "#22d3ee")
        .attr("fill-opacity", 0.35)
        .attr("stroke", "#22d3ee")
        .attr("rx", 3)
        .on("pointerenter", (event) =>
          showTooltip(event, "iqr", `Q1 ${fmt(summary.q1)} – Q3 ${fmt(summary.q3)}`),
        )
        .on("pointermove", (event) => placeTooltip(event))
        .on("pointerleave", hideIfLeftChart)
        .transition("box")
        .duration(duration)
        .attr("x", boxX)
        .attr("width", BOX_W)
        .attr("y", yBox(summary.q3))
        .attr("height", Math.max(0, yBox(summary.q1) - yBox(summary.q3)));

      box
        .selectAll("line.median")
        .data([summary])
        .join("line")
        .attr("class", "median")
        .attr("stroke", "#fff")
        .attr("stroke-width", 2)
        .on("pointerenter", (event) => showTooltip(event, "median", fmt(summary.median)))
        .on("pointermove", (event) => placeTooltip(event))
        .on("pointerleave", hideIfLeftChart)
        .transition("box")
        .duration(duration)
        .attr("x1", boxX)
        .attr("x2", boxX + BOX_W)
        .attr("y1", yBox(summary.median))
        .attr("y2", yBox(summary.median));

      box
        .selectAll<SVGCircleElement, number>("circle.outlier")
        .data(summary.outliers, (d) => String(d))
        .join((enter) =>
          enter
            .append("circle")
            .attr("class", "outlier")
            .attr("r", 2.5)
            .attr("fill", "#f472b6"),
        )
        .on("pointerenter", (event, d) => showTooltip(event, "outlier", fmt(d)))
        .on("pointermove", (event) => placeTooltip(event))
        .on("pointerleave", hideIfLeftChart)
        .transition("box")
        .duration(duration)
        .attr("cx", boxX + BOX_W / 2)
        .attr("cy", (d) => yBox(d));

      gx.attr("transform", `translate(0,${height - MARGIN.bottom})`)
        .call(d3.axisBottom(x).ticks(8).tickSizeOuter(0))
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
    drawRef.current(true);
  }, [samples, binsCount]);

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
          D3.js · SVG · histogram + quartiles
        </div>
      </div>
      <ControlPanel
        dist={dist}
        mean={mean}
        sigma={sigma}
        count={count}
        binsCount={binsCount}
        stats={stats}
        onDist={setDist}
        onMean={setMean}
        onSigma={setSigma}
        onCount={setCount}
        onBinsCount={setBinsCount}
        onResample={() => setSeed((value) => value + 1)}
      />
    </div>
  );
}

function ControlPanel({
  dist,
  mean,
  sigma,
  count,
  binsCount,
  stats,
  onDist,
  onMean,
  onSigma,
  onCount,
  onBinsCount,
  onResample,
}: {
  dist: Dist;
  mean: number;
  sigma: number;
  count: number;
  binsCount: number;
  stats: ReturnType<typeof summarize>;
  onDist: (value: Dist) => void;
  onMean: (value: number) => void;
  onSigma: (value: number) => void;
  onCount: (value: number) => void;
  onBinsCount: (value: number) => void;
  onResample: () => void;
}) {
  const meanLabel = dist === "uniform" ? "Center" : "Mean";
  const sigmaLabel =
    dist === "uniform" ? "Half-width" : dist === "bimodal" ? "Separation" : "Std. dev.";

  return (
    <div role="region" aria-label="Live controls" className="relative z-10 flex h-full min-h-0 w-[min(22rem,40vw)] shrink-0 flex-col border-l border-white/10 bg-black/85 text-white backdrop-blur">
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-white/10 px-4 pb-3 pt-[4.75rem]">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-white/50">Controls</p>
          <p className="mt-1 text-[11px] text-white/40">Reshape the distribution live</p>
        </div>
        <button
          type="button"
          onClick={onResample}
          className="rounded-md border border-white/10 px-2.5 py-1 text-xs text-white/70 hover:bg-white/10"
        >
          Resample
        </button>
      </div>
      <div className="min-h-0 flex-1 space-y-5 overflow-auto px-4 py-3">
        <section>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-widest text-white/50">
            Distribution
          </p>
          <div className="grid grid-cols-2 gap-2">
            {DISTS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onDist(item.id)}
                className={`rounded-full border px-3 py-1 text-xs ${
                  dist === item.id
                    ? "border-white/30 bg-white/15 text-white"
                    : "border-white/10 bg-black/40 text-white/60"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <Slider label={meanLabel} value={mean} min={10} max={90} onChange={onMean} />
          <Slider label={sigmaLabel} value={sigma} min={4} max={24} onChange={onSigma} />
          <Slider label="Samples" value={count} min={50} max={1000} step={10} onChange={onCount} />
          <Slider label="Bins" value={binsCount} min={6} max={40} onChange={onBinsCount} />
        </section>

        <section>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-widest text-white/50">Stats</p>
          <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-xs">
            <dt className="text-white/50">n</dt>
            <dd className="text-right text-white/85">{stats.n}</dd>
            <dt className="text-white/50">Mean</dt>
            <dd className="text-right text-white/85">{fmt(stats.mean)}</dd>
            <dt className="text-white/50">Median</dt>
            <dd className="text-right text-white/85">{fmt(stats.median)}</dd>
            <dt className="text-white/50">Q1 / Q3</dt>
            <dd className="text-right text-white/85">
              {fmt(stats.q1)} / {fmt(stats.q3)}
            </dd>
            <dt className="text-white/50">IQR</dt>
            <dd className="text-right text-white/85">{fmt(stats.iqr)}</dd>
            <dt className="text-white/50">Outliers</dt>
            <dd className="text-right text-white/85">{stats.outliers.length}</dd>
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
