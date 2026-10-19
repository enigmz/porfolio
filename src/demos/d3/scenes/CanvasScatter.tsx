"use client";

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as d3 from "d3";

type Point = { x: number; y: number; color: string; cluster: number };

const COLORS = ["#6366f1", "#22d3ee", "#f472b6", "#f59e0b"];
const LABELS = ["A", "B", "C", "D"];
const CENTERS = [
  { x: 28, y: 32 },
  { x: 72, y: 38 },
  { x: 38, y: 72 },
  { x: 74, y: 70 },
];

function clamp(n: number) {
  return Math.max(0, Math.min(100, n));
}

function generatePoints(count: number, clusterCount: number, spread: number, seed: number) {
  return d3.range(count).map((i) => {
    const cluster = i % clusterCount;
    const center = CENTERS[cluster];
    const nx = d3.randomNormal.source(d3.randomLcg(seed + i * 12.9898))(center.x, spread);
    const ny = d3.randomNormal.source(d3.randomLcg(seed + i * 78.233 + 1))(center.y, spread);
    return { x: clamp(nx()), y: clamp(ny()), color: COLORS[cluster], cluster };
  });
}

export default function CanvasScatter() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const tipTitleRef = useRef<HTMLParagraphElement>(null);
  const tipValueRef = useRef<HTMLParagraphElement>(null);
  const paintRef = useRef<HTMLParagraphElement>(null);
  const [count, setCount] = useState(8000);
  const [size, setSize] = useState(1.6);
  const [opacity, setOpacity] = useState(0.85);
  const [clusterCount, setClusterCount] = useState(4);
  const [spread, setSpread] = useState(7);
  const [visible, setVisible] = useState([true, true, true, true]);
  const [seed, setSeed] = useState(1);
  const points = useMemo(
    () => generatePoints(count, clusterCount, spread, seed),
    [count, clusterCount, spread, seed],
  );
  const pointsRef = useRef(points);
  const settingsRef = useRef({ size, opacity, visible, clusterCount });
  const renderRef = useRef<() => void>(() => {});
  const resetZoomRef = useRef<() => void>(() => {});

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    const tooltip = tooltipRef.current;
    const tipTitle = tipTitleRef.current;
    const tipValue = tipValueRef.current;
    const paintEl = paintRef.current;
    if (!container || !canvas || !tooltip || !tipTitle || !tipValue) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const x = d3.scaleLinear().domain([0, 100]);
    const y = d3.scaleLinear().domain([0, 100]);
    const zoom = d3.zoom<HTMLCanvasElement, unknown>().scaleExtent([0.6, 12]);
    let cssW = 0;
    let cssH = 0;
    let hovered: Point | null = null;
    let tree = d3.quadtree<Point>();

    const visiblePoints = () => {
      const settings = settingsRef.current;
      return pointsRef.current.filter(
        (point) => point.cluster < settings.clusterCount && settings.visible[point.cluster],
      );
    };

    const rebuildTree = () => {
      tree = d3
        .quadtree<Point>()
        .x((d) => d.x)
        .y((d) => d.y)
        .addAll(visiblePoints());
    };

    const hideTooltip = () => {
      hovered = null;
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

    const render = () => {
      const settings = settingsRef.current;
      const transform = d3.zoomTransform(canvas);
      const zx = transform.rescaleX(x);
      const zy = transform.rescaleY(y);
      const start = performance.now();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const dpr = Math.min(window.devicePixelRatio, 2);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#0a0a0f";
      ctx.fillRect(0, 0, cssW, cssH);
      ctx.globalAlpha = settings.opacity;
      const radius = settings.size;
      const pad = radius + 2;
      let drawn = 0;
      for (const point of visiblePoints()) {
        const px = zx(point.x);
        const py = zy(point.y);
        if (px < -pad || py < -pad || px > cssW + pad || py > cssH + pad) continue;
        ctx.fillStyle = point.color;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();
        drawn += 1;
      }
      if (hovered) {
        const px = zx(hovered.x);
        const py = zy(hovered.y);
        ctx.globalAlpha = 1;
        ctx.fillStyle = hovered.color;
        ctx.beginPath();
        ctx.arc(px, py, radius + 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      const ms = performance.now() - start;
      if (paintEl) {
        paintEl.textContent = `${ms.toFixed(1)} ms · ${drawn.toLocaleString()} drawn`;
      }
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio, 2);
      cssW = container.clientWidth;
      cssH = container.clientHeight;
      canvas.width = Math.max(1, Math.floor(cssW * dpr));
      canvas.height = Math.max(1, Math.floor(cssH * dpr));
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      x.range([24, cssW - 16]);
      y.range([cssH - 24, 80]);
      render();
    };

    const onMove = (event: PointerEvent) => {
      const [mx, my] = d3.pointer(event, canvas);
      const transform = d3.zoomTransform(canvas);
      const zx = transform.rescaleX(x);
      const zy = transform.rescaleY(y);
      const dataX = zx.invert(mx);
      const dataY = zy.invert(my);
      const reach = Math.hypot(zx.invert(mx + 16) - dataX, zy.invert(my + 16) - dataY);
      const found = tree.find(dataX, dataY, reach);
      if (!found) {
        if (hovered) {
          hideTooltip();
          render();
        }
        return;
      }
      const changed = hovered !== found;
      hovered = found;
      tipTitle.textContent = `Cluster ${LABELS[found.cluster]}`;
      tipValue.textContent = `x ${found.x.toFixed(1)} · y ${found.y.toFixed(1)}`;
      tooltip.style.opacity = "1";
      placeTooltip(event);
      if (changed) render();
    };

    zoom.on("zoom", () => {
      hideTooltip();
      render();
    });
    d3.select(canvas).call(zoom);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", () => {
      if (!hovered) return;
      hideTooltip();
      render();
    });

    renderRef.current = () => {
      rebuildTree();
      render();
    };
    resetZoomRef.current = () => {
      d3.select(canvas).transition().duration(280).call(zoom.transform, d3.zoomIdentity);
    };

    rebuildTree();
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);
    return () => {
      ro.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      d3.select(canvas).on(".zoom", null);
    };
  }, []);

  useEffect(() => {
    pointsRef.current = points;
    settingsRef.current = { size, opacity, visible, clusterCount };
    renderRef.current();
  }, [points, size, opacity, visible, clusterCount]);

  const toggleCluster = (index: number) => {
    setVisible((current) => current.map((on, i) => (i === index ? !on : on)));
  };

  return (
    <div className="flex h-full min-h-0 w-full">
      <div ref={containerRef} className="relative min-h-0 min-w-0 flex-1 bg-[#0a0a0f]">
        <canvas ref={canvasRef} className="block h-full w-full" />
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
          D3.js · Canvas · {count.toLocaleString()} points · scroll to zoom
        </div>
      </div>
      <ControlPanel
        count={count}
        size={size}
        opacity={opacity}
        clusterCount={clusterCount}
        spread={spread}
        visible={visible}
        paintRef={paintRef}
        onCount={setCount}
        onSize={setSize}
        onOpacity={setOpacity}
        onClusterCount={setClusterCount}
        onSpread={setSpread}
        onToggle={toggleCluster}
        onResample={() => setSeed((value) => value + 1)}
        onResetZoom={() => resetZoomRef.current()}
      />
    </div>
  );
}

function ControlPanel({
  count,
  size,
  opacity,
  clusterCount,
  spread,
  visible,
  paintRef,
  onCount,
  onSize,
  onOpacity,
  onClusterCount,
  onSpread,
  onToggle,
  onResample,
  onResetZoom,
}: {
  count: number;
  size: number;
  opacity: number;
  clusterCount: number;
  spread: number;
  visible: boolean[];
  paintRef: RefObject<HTMLParagraphElement | null>;
  onCount: (value: number) => void;
  onSize: (value: number) => void;
  onOpacity: (value: number) => void;
  onClusterCount: (value: number) => void;
  onSpread: (value: number) => void;
  onToggle: (index: number) => void;
  onResample: () => void;
  onResetZoom: () => void;
}) {
  return (
    <div role="region" aria-label="Live controls" className="relative z-10 flex h-full min-h-0 w-[min(22rem,40vw)] shrink-0 flex-col border-l border-white/10 bg-black/85 text-white backdrop-blur">
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-white/10 px-4 pb-3 pt-[4.75rem]">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-white/50">Controls</p>
          <p className="mt-1 text-[11px] text-white/40">Canvas redraw — watch the paint time</p>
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
          <p className="text-[11px] font-medium uppercase tracking-widest text-white/50">Render</p>
          <p ref={paintRef} className="mt-1 text-sm text-white/85">
            —
          </p>
        </section>

        <section className="space-y-3">
          <Slider label="Points" value={count} min={1000} max={20000} step={500} onChange={onCount} />
          <Slider label="Size" value={size} min={0.8} max={4} step={0.1} onChange={onSize} />
          <Slider
            label="Opacity"
            value={opacity}
            min={0.25}
            max={1}
            step={0.05}
            onChange={onOpacity}
          />
          <Slider label="Spread" value={spread} min={3} max={16} onChange={onSpread} />
        </section>

        <section>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-widest text-white/50">Clusters</p>
          <div className="mb-3 flex gap-2">
            {[2, 3, 4].map((value) => (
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
          <div className="flex flex-col gap-2">
            {LABELS.slice(0, clusterCount).map((label, index) => (
              <button
                key={label}
                type="button"
                onClick={() => onToggle(index)}
                className="flex items-center gap-1.5 text-xs font-medium text-white/80"
                style={{ opacity: visible[index] ? 1 : 0.35 }}
              >
                <span className="h-2 w-2 rounded-full" style={{ background: COLORS[index] }} />
                Cluster {label}
              </button>
            ))}
          </div>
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
  const shown = Number.isInteger(step) || step >= 1 ? String(value) : value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
  return (
    <label className="block">
      <span className="flex items-center justify-between text-xs text-white/50">
        {label}
        <span className="text-white/80">{shown}</span>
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
