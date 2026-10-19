"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import { motionMs } from "@/lib/motion";

type Cluster = {
  id: string;
  name: string;
  cx: number;
  cy: number;
  spread: number;
  n: number;
  color: string;
  visible: boolean;
};

type Point = {
  id: string;
  clusterId: string;
  name: string;
  x: number;
  y: number;
  color: string;
  r: number;
};

const MARGIN = { top: 80, right: 20, bottom: 36, left: 40 };
const INITIAL: Cluster[] = [
  { id: "a", name: "cluster α", cx: 28, cy: 32, spread: 9, n: 40, color: "#6366f1", visible: true },
  { id: "b", name: "cluster β", cx: 68, cy: 58, spread: 9, n: 40, color: "#22d3ee", visible: true },
  { id: "c", name: "cluster γ", cx: 44, cy: 78, spread: 9, n: 40, color: "#f472b6", visible: true },
];

function clamp(n: number) {
  return Math.max(2, Math.min(98, n));
}

function generatePoints(clusters: Cluster[], seed: number): Point[] {
  const points: Point[] = [];
  let index = 0;
  for (const cluster of clusters) {
    for (let k = 0; k < cluster.n; k += 1) {
      const nx = d3.randomNormal.source(d3.randomLcg(index * 12.9898 + seed))(cluster.cx, cluster.spread);
      const ny = d3.randomNormal.source(d3.randomLcg(index * 78.233 + seed + 1))(cluster.cy, cluster.spread);
      const unit = d3.randomLcg(index + seed + 2)();
      points.push({
        id: `${cluster.id}-${k}`,
        clusterId: cluster.id,
        name: cluster.name,
        x: clamp(nx()),
        y: clamp(ny()),
        color: cluster.color,
        r: 3.2 + unit * 3.4,
      });
      index += 1;
    }
  }
  return points;
}

const fmt = (n: number) => n.toFixed(1);

export default function ScatterPlot() {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const tipTitleRef = useRef<HTMLParagraphElement>(null);
  const tipValueRef = useRef<HTMLParagraphElement>(null);
  const [clusters, setClusters] = useState(INITIAL);
  const [seed, setSeed] = useState(1);
  const [selected, setSelected] = useState<Set<string> | null>(null);
  const points = useMemo(() => generatePoints(clusters, seed), [clusters, seed]);
  const clustersRef = useRef(clusters);
  const pointsRef = useRef(points);
  const selectedRef = useRef(selected);
  const drawRef = useRef<(animate: boolean) => void>(() => {});
  clustersRef.current = clusters;
  pointsRef.current = points;
  selectedRef.current = selected;

  useEffect(() => {
    const container = containerRef.current;
    const svgEl = svgRef.current;
    const tooltip = tooltipRef.current;
    const tipTitle = tipTitleRef.current;
    const tipValue = tipValueRef.current;
    if (!container || !svgEl || !tooltip || !tipTitle || !tipValue) return;

    const svg = d3.select(svgEl);
    const dots = svg.append("g");
    const gx = svg.append("g");
    const gy = svg.append("g");
    const brushG = svg.append("g").attr("class", "scatter-brush");
    const x = d3.scaleLinear().domain([0, 100]);
    const y = d3.scaleLinear().domain([0, 100]);
    const brush = d3.brush();
    let visible: Point[] = [];
    const clearBrush = () => {
      brushG.call(brush.move, null);
    };

    const styleAxis = (g: d3.Selection<SVGGElement, unknown, null, undefined>) => {
      g.selectAll("text").attr("fill", "rgba(255,255,255,0.55)").attr("font-size", 10);
      g.selectAll("line").attr("stroke", "rgba(255,255,255,0.12)");
      g.select(".domain").attr("stroke", "rgba(255,255,255,0.15)");
    };

    const hideTooltip = () => {
      tooltip.style.opacity = "0";
      tipTitle.textContent = "";
      tipValue.textContent = "";
      dots.selectAll<SVGCircleElement, Point>("circle").attr("stroke-width", 1);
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

    const showTooltip = (event: PointerEvent, point: Point) => {
      tipTitle.textContent = point.name;
      tipValue.textContent = `x ${fmt(point.x)} · y ${fmt(point.y)}`;
      tooltip.style.opacity = "1";
      placeTooltip(event);
      dots
        .selectAll<SVGCircleElement, Point>("circle")
        .attr("stroke-width", (d) => (d.id === point.id ? 2.2 : 1));
    };

    const applySelection = () => {
      const picked = selectedRef.current;
      dots
        .selectAll<SVGCircleElement, Point>("circle")
        .attr("fill-opacity", (d) => (!picked || picked.has(d.id) ? 0.82 : 0.12))
        .attr("stroke-opacity", (d) => (!picked || picked.has(d.id) ? 0.95 : 0.18));
    };

    const visibleOf = () => {
      const active = new Set(clustersRef.current.filter((cluster) => cluster.visible).map((cluster) => cluster.id));
      return pointsRef.current.filter((point) => active.has(point.clusterId));
    };

    const updateHover = (event: PointerEvent) => {
      if (event.buttons) {
        hideTooltip();
        return;
      }
      if (visible.length === 0) {
        hideTooltip();
        return;
      }
      const [mx, my] = d3.pointer(event, svgEl);
      const delaunay = d3.Delaunay.from(
        visible,
        (d) => x(d.x),
        (d) => y(d.y),
      );
      const index = delaunay.find(mx, my);
      const point = visible[index];
      if (!point) {
        hideTooltip();
        return;
      }
      const dx = x(point.x) - mx;
      const dy = y(point.y) - my;
      if (dx * dx + dy * dy > 30 * 30) {
        hideTooltip();
        return;
      }
      showTooltip(event, point);
    };

    brush.on("start", () => hideTooltip()).on("brush end", (event) => {
      const selection = event.selection as [[number, number], [number, number]] | null;
      if (!selection) {
        selectedRef.current = null;
        setSelected(null);
        applySelection();
        return;
      }
      const [[x0, y0], [x1, y1]] = selection;
      const ids = new Set(
        visible
          .filter((point) => {
            const px = x(point.x);
            const py = y(point.y);
            return px >= x0 && px <= x1 && py >= y0 && py <= y1;
          })
          .map((point) => point.id),
      );
      selectedRef.current = ids;
      setSelected(new Set(ids));
      applySelection();
    });

    const draw = (animate: boolean) => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width < 8 || height < 8) return;
      svg.attr("viewBox", [0, 0, width, height]);
      x.range([MARGIN.left, width - MARGIN.right]);
      y.range([height - MARGIN.bottom, MARGIN.top]);
      visible = visibleOf();
      const duration = animate ? motionMs(400) : 0;

      brush.extent([
        [MARGIN.left, MARGIN.top],
        [width - MARGIN.right, height - MARGIN.bottom],
      ]);
      brushG.call(brush);
      brushG.selectAll(".selection").attr("fill", "#22d3ee").attr("fill-opacity", 0.12).attr("stroke", "#67e8f9");
      brushG.selectAll(".overlay").attr("cursor", "crosshair").style("pointer-events", "all");

      const circles = dots
        .selectAll<SVGCircleElement, Point>("circle")
        .data(visible, (d) => d.id)
        .join(
          (enter) =>
            enter
              .append("circle")
              .attr("fill", (d) => d.color)
              .attr("stroke", (d) => d.color)
              .attr("r", 0),
          (update) => update,
          (exit) =>
            exit
              .transition("dots")
              .duration(duration)
              .attr("r", 0)
              .remove(),
        );

      circles
        .transition("dots")
        .duration(duration)
        .ease(d3.easeCubicOut)
        .attr("cx", (d) => x(d.x))
        .attr("cy", (d) => y(d.y))
        .attr("r", (d) => d.r)
        .attr("fill", (d) => d.color)
        .attr("stroke", (d) => d.color);

      applySelection();

      gx.attr("transform", `translate(0,${height - MARGIN.bottom})`)
        .call(d3.axisBottom(x).ticks(8).tickSizeOuter(0))
        .call(styleAxis);
      gy.attr("transform", `translate(${MARGIN.left},0)`)
        .call(d3.axisLeft(y).ticks(6).tickSizeOuter(0))
        .call(styleAxis);
    };

    brushG
      .on("pointermove", (event: PointerEvent) => updateHover(event))
      .on("pointerleave", hideTooltip);

    drawRef.current = (animate) => {
      clearBrush();
      draw(animate);
    };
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
    selectedRef.current = null;
    setSelected(null);
    drawRef.current(true);
  }, [points, clusters]);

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
          <p ref={tipTitleRef} className="text-[10px] font-medium uppercase tracking-widest text-white/45" />
          <p ref={tipValueRef} className="mt-0.5 text-sm font-medium" />
        </div>
        <div className="pointer-events-none absolute bottom-4 left-4 flex flex-wrap items-center gap-3 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
          <span className="inline-block h-2 w-2 rounded-full bg-orange-400" />
          D3.js · SVG · hover or brush
          {clusters.map((cluster) => (
            <span
              key={cluster.id}
              className="flex items-center gap-1 text-white/70"
              style={{ opacity: cluster.visible ? 1 : 0.35 }}
            >
              <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: cluster.color }} />
              {cluster.name}
            </span>
          ))}
        </div>
      </div>
      <ControlPanel
        clusters={clusters}
        points={points}
        selected={selected}
        onPatch={patchCluster}
        onResample={() => setSeed((value) => value + 1)}
      />
    </div>
  );
}

function ControlPanel({
  clusters,
  points,
  selected,
  onPatch,
  onResample,
}: {
  clusters: Cluster[];
  points: Point[];
  selected: Set<string> | null;
  onPatch: (id: string, patch: Partial<Cluster>) => void;
  onResample: () => void;
}) {
  const visiblePoints = points.filter((point) => clusters.find((cluster) => cluster.id === point.clusterId)?.visible);
  const counted = selected
    ? visiblePoints.filter((point) => selected.has(point.id))
    : visiblePoints;

  return (
    <div role="region" aria-label="Live controls" className="relative z-10 flex h-full min-h-0 w-[min(22rem,40vw)] shrink-0 flex-col border-l border-white/10 bg-black/85 text-white backdrop-blur">
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-white/10 px-4 pb-3 pt-[4.75rem]">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-white/50">Controls</p>
          <p className="mt-1 text-[11px] text-white/40">Drag on the chart to brush a selection</p>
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
            {selected ? "Selected" : "Visible"}
          </p>
          <p className="text-sm text-white/85">{counted.length} points</p>
          <div className="mt-2 space-y-1">
            {clusters.map((cluster) => {
              const n = counted.filter((point) => point.clusterId === cluster.id).length;
              return (
                <p key={cluster.id} className="flex items-center justify-between text-xs text-white/60">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full" style={{ background: cluster.color }} />
                    {cluster.name}
                  </span>
                  {n}
                </p>
              );
            })}
          </div>
        </section>

        <section className="space-y-4">
          <p className="text-[11px] font-medium uppercase tracking-widest text-white/50">Clusters</p>
          {clusters.map((cluster) => (
            <div key={cluster.id} className="space-y-2">
              <button
                type="button"
                onClick={() => onPatch(cluster.id, { visible: !cluster.visible })}
                className="flex items-center gap-1.5 text-xs font-medium text-white/80"
                style={{ opacity: cluster.visible ? 1 : 0.4 }}
              >
                <span className="h-2 w-2 rounded-full" style={{ background: cluster.color }} />
                {cluster.name}
              </button>
              <Slider
                label="X"
                value={cluster.cx}
                min={8}
                max={92}
                onChange={(cx) => onPatch(cluster.id, { cx })}
              />
              <Slider
                label="Y"
                value={cluster.cy}
                min={8}
                max={92}
                onChange={(cy) => onPatch(cluster.id, { cy })}
              />
              <Slider
                label="Spread"
                value={cluster.spread}
                min={3}
                max={20}
                onChange={(spread) => onPatch(cluster.id, { spread })}
              />
              <Slider
                label="Points"
                value={cluster.n}
                min={10}
                max={80}
                step={5}
                onChange={(n) => onPatch(cluster.id, { n })}
              />
            </div>
          ))}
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
