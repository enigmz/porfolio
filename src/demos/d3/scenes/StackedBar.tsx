"use client";

import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";

type Mode = "stacked" | "grouped";
type Key = (typeof KEYS)[number];
type Row = { quarter: string; alpha: number; beta: number; gamma: number };
type Cell = { quarter: string; key: Key; y0: number; y1: number };

const KEYS = ["alpha", "beta", "gamma"] as const;
const COLORS: Record<Key, string> = {
  alpha: "#6366f1",
  beta: "#22d3ee",
  gamma: "#f472b6",
};
const QUARTERS = ["Q1", "Q2", "Q3", "Q4"];
const MARGIN = { top: 88, right: 20, bottom: 36, left: 44 };

const INITIAL: Row[] = [
  { quarter: "Q1", alpha: 28, beta: 22, gamma: 18 },
  { quarter: "Q2", alpha: 34, beta: 19, gamma: 24 },
  { quarter: "Q3", alpha: 41, beta: 27, gamma: 16 },
  { quarter: "Q4", alpha: 36, beta: 31, gamma: 21 },
];

export default function StackedBar() {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [mode, setMode] = useState<Mode>("stacked");
  const [rows, setRows] = useState<Row[]>(INITIAL);
  const rowsRef = useRef(rows);
  const modeRef = useRef(mode);
  const drawRef = useRef<(animate: boolean) => void>(() => {});
  rowsRef.current = rows;
  modeRef.current = mode;

  useEffect(() => {
    const container = containerRef.current;
    const svgEl = svgRef.current;
    if (!container || !svgEl) return;

    const svg = d3.select(svgEl);
    const gx = svg.append("g");
    const gy = svg.append("g");
    const bars = svg.append("g");

    const x = d3.scaleBand<string>().domain(QUARTERS).padding(0.22);
    const xInner = d3.scaleBand<Key>().domain([...KEYS]).padding(0.08);
    const y = d3.scaleLinear();

    const styleAxis = (g: d3.Selection<SVGGElement, unknown, null, undefined>) => {
      g.selectAll("text").attr("fill", "rgba(255,255,255,0.55)").attr("font-size", 11);
      g.selectAll("line").attr("stroke", "rgba(255,255,255,0.12)");
      g.select(".domain").attr("stroke", "rgba(255,255,255,0.15)");
    };

    const draw = (animate: boolean) => {
      const data = rowsRef.current;
      const currentMode = modeRef.current;
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width < 8 || height < 8) return;
      svg.attr("viewBox", [0, 0, width, height]);
      x.range([MARGIN.left, width - MARGIN.right]);
      xInner.range([0, x.bandwidth()]);

      const max =
        currentMode === "stacked"
          ? d3.max(data, (d) => d.alpha + d.beta + d.gamma) ?? 100
          : d3.max(data, (d) => Math.max(d.alpha, d.beta, d.gamma)) ?? 50;
      y.domain([0, Math.max(10, max * 1.12)]).range([height - MARGIN.bottom, MARGIN.top]);

      const stacked = d3.stack<Row>().keys([...KEYS])(data);
      const layers: Cell[][] =
        currentMode === "stacked"
          ? stacked.map((layer) =>
              layer.map((d) => ({
                quarter: d.data.quarter,
                key: layer.key as Key,
                y0: d[0],
                y1: d[1],
              })),
            )
          : KEYS.map((key) =>
              data.map((row) => ({
                quarter: row.quarter,
                key,
                y0: 0,
                y1: row[key],
              })),
            );

      const duration = animate ? 450 : 0;

      bars
        .selectAll<SVGGElement, Cell[]>("g.series")
        .data(layers, (d) => d[0]?.key)
        .join("g")
        .attr("class", "series")
        .attr("fill", (d) => COLORS[d[0].key])
        .selectAll<SVGRectElement, Cell>("rect")
        .data(
          (d) => d,
          (d) => `${d.quarter}-${d.key}`,
        )
        .join("rect")
        .attr("rx", 2)
        .transition("bars")
        .duration(duration)
        .ease(d3.easeCubicOut)
        .attr("x", (d) =>
          currentMode === "stacked"
            ? (x(d.quarter) ?? 0)
            : (x(d.quarter) ?? 0) + (xInner(d.key) ?? 0),
        )
        .attr("width", currentMode === "stacked" ? x.bandwidth() : xInner.bandwidth())
        .attr("y", (d) => y(d.y1))
        .attr("height", (d) => Math.max(0, y(d.y0) - y(d.y1)));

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
    drawRef.current(true);
  }, [rows, mode]);

  const setCell = (quarter: string, key: Key, raw: string) => {
    const value = Number(raw);
    if (!Number.isFinite(value)) return;
    const next = Math.max(0, value);
    setRows((current) =>
      current.map((row) => (row.quarter === quarter ? { ...row, [key]: next } : row)),
    );
  };

  return (
    <div className="flex h-full min-h-0 w-full">
      <div ref={containerRef} className="relative min-h-0 min-w-0 flex-1 bg-[#0a0a0f]">
        <svg ref={svgRef} className="block h-full w-full" />
        <div className="absolute left-4 top-16 z-10 flex gap-2">
          {(["stacked", "grouped"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setMode(value)}
              className={`rounded-full border px-3 py-1 text-xs capitalize ${
                mode === value
                  ? "border-white/30 bg-white/15 text-white"
                  : "border-white/10 bg-black/40 text-white/60"
              }`}
            >
              {value}
            </button>
          ))}
        </div>
        <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-3 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
          <span className="inline-block h-2 w-2 rounded-full bg-orange-400" />
          D3.js · SVG
          {KEYS.map((key) => (
            <span key={key} className="flex items-center gap-1 text-white/70">
              <span className="h-2 w-2 rounded-full" style={{ background: COLORS[key] }} />
              {key}
            </span>
          ))}
        </div>
      </div>
      <DataPanel rows={rows} onChange={setCell} />
    </div>
  );
}

function DataPanel({
  rows,
  onChange,
}: {
  rows: Row[];
  onChange: (quarter: string, key: Key, raw: string) => void;
}) {
  return (
    <div role="region" aria-label="Live controls" className="relative z-10 flex h-full min-h-0 w-[min(22rem,40vw)] shrink-0 flex-col border-l border-white/10 bg-black/85 text-white backdrop-blur">
      <div className="shrink-0 border-b border-white/10 px-4 pb-3 pt-[4.75rem]">
        <p className="text-xs font-medium uppercase tracking-widest text-white/50">Live data</p>
        <p className="mt-1 text-[11px] text-white/40">Edit a value — the bars animate to match</p>
      </div>
      <div className="min-h-0 flex-1 overflow-auto px-4 py-3">
        <div className="grid grid-cols-[2.6rem_1fr_1fr_1fr] items-center gap-x-2 gap-y-2 text-xs">
          <span />
          {KEYS.map((key) => (
            <span key={key} className="flex items-center justify-center gap-1.5 text-white/55">
              <span className="h-2 w-2 rounded-full" style={{ background: COLORS[key] }} />
              {key}
            </span>
          ))}
          {rows.map((row) => (
            <QuarterRow key={row.quarter} row={row} onChange={onChange} />
          ))}
        </div>
      </div>
    </div>
  );
}

function QuarterRow({
  row,
  onChange,
}: {
  row: Row;
  onChange: (quarter: string, key: Key, raw: string) => void;
}) {
  return (
    <>
      <span className="text-sm font-medium text-white/80">{row.quarter}</span>
      {KEYS.map((key) => (
        <input
          key={key}
          type="number"
          min={0}
          step={1}
          inputMode="numeric"
          aria-label={`${row.quarter} ${key}`}
          value={row[key]}
          onChange={(event) => onChange(row.quarter, key, event.target.value)}
          onWheel={(event) => event.currentTarget.blur()}
          className="w-full rounded-md border border-white/10 bg-black/40 px-2 py-1.5 text-center text-sm text-white outline-none focus:border-white/25"
        />
      ))}
    </>
  );
}
