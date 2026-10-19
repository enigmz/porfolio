"use client";

import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import { hexbin as d3Hexbin } from "d3-hexbin";
import { motionMs } from "@/lib/motion";
import type { HexbinBin } from "d3-hexbin";

type Scheme = "cool" | "viridis" | "ylorrd";
type Cluster = { id: string; label: string; meanX: number; meanY: number; spread: number };

const MARGIN = { top: 80, right: 16, bottom: 36, left: 40 };
const SCHEMES: Record<Scheme, (t: number) => string> = {
  cool: d3.interpolateCool,
  viridis: d3.interpolateViridis,
  ylorrd: d3.interpolateYlOrRd,
};
const CLUSTER_COLORS = ["#6366f1", "#22d3ee", "#f472b6"];
const INITIAL_CLUSTERS: Cluster[] = [
  { id: "a", label: "A", meanX: 35, meanY: 40, spread: 10 },
  { id: "b", label: "B", meanX: 68, meanY: 62, spread: 9 },
  { id: "c", label: "C", meanX: 50, meanY: 22, spread: 8 },
];

function clamp(n: number) {
  return Math.max(0, Math.min(100, n));
}

function generatePoints(count: number, clusters: Cluster[]): [number, number][] {
  if (clusters.length === 0) return [];
  return d3.range(count).map((i) => {
    const cluster = clusters[i % clusters.length];
    const nx = d3.randomNormal.source(d3.randomLcg(i * 12.9898 + 0.1))(
      cluster.meanX,
      cluster.spread,
    );
    const ny = d3.randomNormal.source(d3.randomLcg(i * 78.233 + 0.3))(
      cluster.meanY,
      cluster.spread,
    );
    return [clamp(nx()), clamp(ny())];
  });
}

export default function Hexbin() {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const countRef = useRef<HTMLParagraphElement>(null);
  const [radius, setRadius] = useState(10);
  const [count, setCount] = useState(1800);
  const [clusterCount, setClusterCount] = useState(2);
  const [clusters, setClusters] = useState(INITIAL_CLUSTERS);
  const [showPoints, setShowPoints] = useState(false);
  const [scheme, setScheme] = useState<Scheme>("cool");
  const settingsRef = useRef({ radius, count, clusterCount, clusters, showPoints, scheme });
  const drawRef = useRef<(animate: boolean) => void>(() => {});
  settingsRef.current = { radius, count, clusterCount, clusters, showPoints, scheme };

  useEffect(() => {
    const container = containerRef.current;
    const svgEl = svgRef.current;
    const tooltip = tooltipRef.current;
    const countEl = countRef.current;
    if (!container || !svgEl || !tooltip || !countEl) return;

    const svg = d3.select(svgEl);
    const pointsG = svg.append("g");
    const hexG = svg.append("g");
    const gx = svg.append("g");
    const gy = svg.append("g");
    const x = d3.scaleLinear().domain([0, 100]);
    const y = d3.scaleLinear().domain([0, 100]);
    const color = d3.scaleSequential(SCHEMES.cool);

    const styleAxis = (g: d3.Selection<SVGGElement, unknown, null, undefined>) => {
      g.selectAll("text").attr("fill", "rgba(255,255,255,0.55)").attr("font-size", 10);
      g.selectAll("line").attr("stroke", "rgba(255,255,255,0.12)");
      g.select(".domain").attr("stroke", "rgba(255,255,255,0.15)");
    };

    const hideTooltip = () => {
      tooltip.style.opacity = "0";
      countEl.textContent = "";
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

    const showTooltip = (event: PointerEvent, bin: HexbinBin<[number, number]>) => {
      countEl.textContent = `${bin.length.toLocaleString()} points`;
      tooltip.style.opacity = "1";
      placeTooltip(event);
    };

    const draw = (animate: boolean) => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width < 8 || height < 8) return;
      const settings = settingsRef.current;
      const active = settings.clusters.slice(0, settings.clusterCount);
      const points = generatePoints(settings.count, active);
      svg.attr("viewBox", [0, 0, width, height]);
      x.range([MARGIN.left, width - MARGIN.right]);
      y.range([height - MARGIN.bottom, MARGIN.top]);

      const hexbin = d3Hexbin<[number, number]>()
        .x((d) => x(d[0]))
        .y((d) => y(d[1]))
        .radius(settings.radius)
        .extent([
          [MARGIN.left, MARGIN.top],
          [width - MARGIN.right, height - MARGIN.bottom],
        ]);

      const bins = hexbin(points);
      color.interpolator(SCHEMES[settings.scheme]).domain([0, d3.max(bins, (b) => b.length) ?? 1]);
      const duration = animate ? motionMs(350) : 0;

      pointsG
        .selectAll<SVGCircleElement, [number, number]>("circle")
        .data(settings.showPoints ? points : [], (_, i) => i)
        .join(
          (enter) =>
            enter
              .append("circle")
              .attr("r", 1.15)
              .attr("fill", "#fff")
              .attr("fill-opacity", 0.28)
              .attr("pointer-events", "none"),
          (update) => update,
          (exit) => exit.remove(),
        )
        .attr("cx", (d) => x(d[0]))
        .attr("cy", (d) => y(d[1]));

      hexG
        .selectAll<SVGPathElement, HexbinBin<[number, number]>>("path")
        .data(bins, (d) => `${Math.round(d.x)}:${Math.round(d.y)}`)
        .join(
          (enter) =>
            enter
              .append("path")
              .attr("stroke", "#0a0a0f")
              .attr("stroke-width", 0.6)
              .attr("fill-opacity", 0),
          (update) => update,
          (exit) =>
            exit
              .transition("hex")
              .duration(duration)
              .attr("fill-opacity", 0)
              .remove(),
        )
        .on("pointerenter", function (event, d) {
          d3.select(this).attr("stroke", "#fff").attr("stroke-width", 1.2).raise();
          showTooltip(event, d);
        })
        .on("pointermove", (event) => placeTooltip(event))
        .on("pointerleave", function (event) {
          d3.select(this).attr("stroke", "#0a0a0f").attr("stroke-width", 0.6);
          const next = event.relatedTarget as Node | null;
          if (next && hexG.node()?.contains(next)) return;
          hideTooltip();
        })
        .transition("hex")
        .duration(duration)
        .ease(d3.easeCubicOut)
        .attr("d", hexbin.hexagon())
        .attr("transform", (d) => `translate(${d.x},${d.y})`)
        .attr("fill", (d) => color(d.length))
        .attr("fill-opacity", 0.92);

      gx.attr("transform", `translate(0,${height - MARGIN.bottom})`)
        .call(d3.axisBottom(x).ticks(6).tickSizeOuter(0))
        .call(styleAxis);
      gy.attr("transform", `translate(${MARGIN.left},0)`)
        .call(d3.axisLeft(y).ticks(6).tickSizeOuter(0))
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
  }, [radius, count, clusterCount, clusters, showPoints, scheme]);

  const patchCluster = (id: string, patch: Partial<Cluster>) => {
    setClusters((current) => current.map((cluster) => (cluster.id === id ? { ...cluster, ...patch } : cluster)));
  };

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
          <p className="text-[10px] font-medium uppercase tracking-widest text-white/45">Hexagon</p>
          <p ref={countRef} className="mt-0.5 text-sm font-medium" />
        </div>
        <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
          <span className="inline-block h-2 w-2 rounded-full bg-orange-400" />
          D3.js · SVG · {count.toLocaleString()} points aggregated
        </div>
      </div>
      <ControlPanel
        radius={radius}
        count={count}
        clusterCount={clusterCount}
        clusters={clusters}
        showPoints={showPoints}
        scheme={scheme}
        onRadius={setRadius}
        onCount={setCount}
        onClusterCount={setClusterCount}
        onPatchCluster={patchCluster}
        onShowPoints={setShowPoints}
        onScheme={setScheme}
      />
    </div>
  );
}

function ControlPanel({
  radius,
  count,
  clusterCount,
  clusters,
  showPoints,
  scheme,
  onRadius,
  onCount,
  onClusterCount,
  onPatchCluster,
  onShowPoints,
  onScheme,
}: {
  radius: number;
  count: number;
  clusterCount: number;
  clusters: Cluster[];
  showPoints: boolean;
  scheme: Scheme;
  onRadius: (value: number) => void;
  onCount: (value: number) => void;
  onClusterCount: (value: number) => void;
  onPatchCluster: (id: string, patch: Partial<Cluster>) => void;
  onShowPoints: (value: boolean) => void;
  onScheme: (value: Scheme) => void;
}) {
  return (
    <div role="region" aria-label="Live controls" className="relative z-10 flex h-full min-h-0 w-[min(22rem,40vw)] shrink-0 flex-col border-l border-white/10 bg-black/85 text-white backdrop-blur">
      <div className="shrink-0 border-b border-white/10 px-4 pb-3 pt-[4.75rem]">
        <p className="text-xs font-medium uppercase tracking-widest text-white/50">Controls</p>
        <p className="mt-1 text-[11px] text-white/40">Tune aggregation, clusters and color</p>
      </div>
      <div className="min-h-0 flex-1 space-y-5 overflow-auto px-4 py-3">
        <section className="space-y-3">
          <Slider
            label="Hex radius"
            value={radius}
            min={6}
            max={22}
            onChange={onRadius}
          />
          <Slider
            label="Points"
            value={count}
            min={200}
            max={4000}
            step={100}
            onChange={onCount}
          />
        </section>

        <section>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-widest text-white/50">Clusters</p>
          <div className="mb-3 flex gap-2">
            {[1, 2, 3].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => onClusterCount(value)}
                className={`rounded-full border px-3 py-1 text-xs ${
                  clusterCount === value
                    ? "border-white/30 bg-white/15 text-white"
                    : "border-white/10 bg-black/40 text-white/60"
                }`}
              >
                {value}
              </button>
            ))}
          </div>
          <div className="space-y-4">
            {clusters.slice(0, clusterCount).map((cluster, index) => (
              <div key={cluster.id} className="space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-medium text-white/70">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ background: CLUSTER_COLORS[index] }}
                  />
                  Cluster {cluster.label}
                </p>
                <Slider
                  label="X"
                  value={cluster.meanX}
                  min={5}
                  max={95}
                  onChange={(meanX) => onPatchCluster(cluster.id, { meanX })}
                />
                <Slider
                  label="Y"
                  value={cluster.meanY}
                  min={5}
                  max={95}
                  onChange={(meanY) => onPatchCluster(cluster.id, { meanY })}
                />
                <Slider
                  label="Spread"
                  value={cluster.spread}
                  min={3}
                  max={20}
                  onChange={(spread) => onPatchCluster(cluster.id, { spread })}
                />
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <p className="text-[11px] font-medium uppercase tracking-widest text-white/50">Display</p>
          <label className="flex items-center justify-between gap-3 text-sm text-white/80">
            Raw points
            <input
              type="checkbox"
              checked={showPoints}
              onChange={(event) => onShowPoints(event.target.checked)}
              className="h-4 w-4 accent-cyan-300"
            />
          </label>
          <label className="block text-xs text-white/50">
            Color
            <select
              value={scheme}
              onChange={(event) => onScheme(event.target.value as Scheme)}
              className="mt-1 w-full rounded-md border border-white/10 bg-black/40 px-2 py-1.5 text-sm text-white outline-none focus:border-white/25"
            >
              <option value="cool">Cool</option>
              <option value="viridis">Viridis</option>
              <option value="ylorrd">YlOrRd</option>
            </select>
          </label>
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
