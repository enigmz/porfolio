"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import { motionMs } from "@/lib/motion";
import {
  sankey,
  sankeyCenter,
  sankeyJustify,
  sankeyLeft,
  sankeyLinkHorizontal,
  sankeyRight,
  type SankeyGraph,
  type SankeyLink,
  type SankeyNode,
} from "d3-sankey";

type NodeExtra = { name: string };
type LinkExtra = Record<never, never>;
type SNode = SankeyNode<NodeExtra, LinkExtra>;
type SLink = SankeyLink<NodeExtra, LinkExtra>;
type Align = "justify" | "left" | "right" | "center";
type Flow = { source: string; target: string; value: number };
type Focus =
  | { kind: "link"; source: string; target: string }
  | { kind: "node"; name: string }
  | null;

const NODE_NAMES = [
  "Direct",
  "Search",
  "Social",
  "Landing",
  "Blog",
  "Signup",
  "Bounce",
  "Purchase",
  "Churn",
];

const INITIAL_FLOWS: Flow[] = [
  { source: "Direct", target: "Landing", value: 20 },
  { source: "Search", target: "Landing", value: 30 },
  { source: "Search", target: "Blog", value: 15 },
  { source: "Social", target: "Blog", value: 18 },
  { source: "Social", target: "Landing", value: 8 },
  { source: "Landing", target: "Signup", value: 34 },
  { source: "Landing", target: "Bounce", value: 24 },
  { source: "Blog", target: "Signup", value: 14 },
  { source: "Blog", target: "Bounce", value: 19 },
  { source: "Signup", target: "Purchase", value: 30 },
  { source: "Signup", target: "Churn", value: 18 },
];

const PALETTE = [
  "#6366f1",
  "#22d3ee",
  "#f472b6",
  "#f59e0b",
  "#34d399",
  "#a78bfa",
  "#fb7185",
  "#38bdf8",
  "#facc15",
];

const ALIGNS = {
  justify: sankeyJustify,
  left: sankeyLeft,
  right: sankeyRight,
  center: sankeyCenter,
} as const;

const color = d3.scaleOrdinal<string, string>(NODE_NAMES, PALETTE);
const nodeIndex = new Map(NODE_NAMES.map((name, i) => [name, i]));

function nodeName(node: SLink["source"] | SLink["target"]) {
  return typeof node === "object" ? node.name : String(node);
}

function linkId(link: SLink) {
  return `${nodeName(link.source)}→${nodeName(link.target)}`;
}

function nodeTotal(name: string, flows: Flow[]) {
  const outgoing = d3.sum(flows.filter((flow) => flow.source === name), (flow) => flow.value);
  const incoming = d3.sum(flows.filter((flow) => flow.target === name), (flow) => flow.value);
  return Math.max(outgoing, incoming);
}

export default function Sankey() {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const tipTitleRef = useRef<HTMLParagraphElement>(null);
  const tipValueRef = useRef<HTMLParagraphElement>(null);
  const [flows, setFlows] = useState(INITIAL_FLOWS);
  const [align, setAlign] = useState<Align>("justify");
  const [nodeWidth, setNodeWidth] = useState(14);
  const [nodePadding, setNodePadding] = useState(16);
  const settingsRef = useRef({ flows, align, nodeWidth, nodePadding });
  const drawRef = useRef<(animate: boolean) => void>(() => {});
  const totals = useMemo(
    () => NODE_NAMES.map((name) => ({ name, value: nodeTotal(name, flows) })),
    [flows],
  );

  useEffect(() => {
    const container = containerRef.current;
    const svgEl = svgRef.current;
    const tooltip = tooltipRef.current;
    const tipTitle = tipTitleRef.current;
    const tipValue = tipValueRef.current;
    if (!container || !svgEl || !tooltip || !tipTitle || !tipValue) return;

    const svg = d3.select(svgEl);
    const linksG = svg.append("g").attr("fill", "none");
    const nodesG = svg.append("g");
    const labelsG = svg.append("g");
    let focus: Focus = null;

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

    const linkRelated = (link: SLink) => {
      if (!focus) return true;
      if (focus.kind === "link") {
        return nodeName(link.source) === focus.source && nodeName(link.target) === focus.target;
      }
      return nodeName(link.source) === focus.name || nodeName(link.target) === focus.name;
    };

    const nodeRelated = (node: SNode) => {
      if (!focus) return true;
      if (focus.kind === "node") return node.name === focus.name;
      return node.name === focus.source || node.name === focus.target;
    };

    const applyHighlight = () => {
      linksG
        .selectAll<SVGPathElement, SLink>("path")
        .attr("stroke-opacity", (d) => (linkRelated(d) ? 0.55 : 0.08));
      nodesG
        .selectAll<SVGRectElement, SNode>("rect")
        .attr("fill-opacity", (d) => (nodeRelated(d) ? 1 : 0.18));
      labelsG
        .selectAll<SVGTextElement, SNode>("text")
        .attr("fill-opacity", (d) => (nodeRelated(d) ? 1 : 0.25));
    };

    const draw = (animate: boolean) => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width < 8 || height < 8) return;
      const settings = settingsRef.current;
      svg.attr("viewBox", [0, 0, width, height]);
      const duration = animate ? motionMs(400) : 0;

      const layout = sankey<NodeExtra, LinkExtra>()
        .nodeWidth(settings.nodeWidth)
        .nodePadding(settings.nodePadding)
        .nodeAlign(ALIGNS[settings.align])
        .extent([
          [20, 80],
          [width - 20, height - 16],
        ]);

      const graph: SankeyGraph<NodeExtra, LinkExtra> = layout({
        nodes: NODE_NAMES.map((name) => ({ name })),
        links: settings.flows.map((flow) => ({
          source: nodeIndex.get(flow.source)!,
          target: nodeIndex.get(flow.target)!,
          value: Math.max(1, flow.value),
        })),
      });

      const links = linksG
        .selectAll<SVGPathElement, SLink>("path")
        .data(graph.links, linkId)
        .join("path")
        .attr("stroke", (d) => color(nodeName(d.source)))
        .on("pointerenter", function (event, d) {
          focus = { kind: "link", source: nodeName(d.source), target: nodeName(d.target) };
          d3.select(this).raise();
          const sourceValue = (d.source as SNode).value ?? d.value;
          const share = sourceValue ? Math.round((d.value / sourceValue) * 100) : 0;
          tipTitle.textContent = `${nodeName(d.source)} → ${nodeName(d.target)}`;
          tipValue.textContent = `${d.value} · ${share}% of ${nodeName(d.source)}`;
          tooltip.style.opacity = "1";
          placeTooltip(event);
          applyHighlight();
        })
        .on("pointermove", (event) => placeTooltip(event))
        .on("pointerleave", () => {
          focus = null;
          hideTooltip();
          applyHighlight();
        });

      links
        .transition("sankey")
        .duration(duration)
        .ease(d3.easeCubicOut)
        .attr("d", sankeyLinkHorizontal())
        .attr("stroke-width", (d) => Math.max(1, d.width ?? 1));

      nodesG
        .selectAll<SVGRectElement, SNode>("rect")
        .data(graph.nodes, (d) => d.name)
        .join("rect")
        .attr("rx", 2)
        .attr("fill", (d) => color(d.name))
        .on("pointerenter", (event, d) => {
          focus = { kind: "node", name: d.name };
          tipTitle.textContent = d.name;
          tipValue.textContent = `${d.value ?? 0} total`;
          tooltip.style.opacity = "1";
          placeTooltip(event);
          applyHighlight();
        })
        .on("pointermove", (event) => placeTooltip(event))
        .on("pointerleave", () => {
          focus = null;
          hideTooltip();
          applyHighlight();
        })
        .transition("sankey")
        .duration(duration)
        .ease(d3.easeCubicOut)
        .attr("x", (d) => d.x0 ?? 0)
        .attr("y", (d) => d.y0 ?? 0)
        .attr("width", (d) => (d.x1 ?? 0) - (d.x0 ?? 0))
        .attr("height", (d) => Math.max(1, (d.y1 ?? 0) - (d.y0 ?? 0)));

      labelsG
        .selectAll<SVGTextElement, SNode>("text")
        .data(graph.nodes, (d) => d.name)
        .join("text")
        .attr("dy", "0.35em")
        .attr("fill", "rgba(255,255,255,0.85)")
        .attr("font-size", 11)
        .attr("pointer-events", "none")
        .text((d) => d.name)
        .transition("sankey")
        .duration(duration)
        .attr("x", (d) => ((d.x0 ?? 0) < width / 2 ? (d.x1 ?? 0) + 6 : (d.x0 ?? 0) - 6))
        .attr("y", (d) => ((d.y0 ?? 0) + (d.y1 ?? 0)) / 2)
        .attr("text-anchor", (d) => ((d.x0 ?? 0) < width / 2 ? "start" : "end"));

      applyHighlight();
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
    settingsRef.current = { flows, align, nodeWidth, nodePadding };
    drawRef.current(true);
  }, [flows, align, nodeWidth, nodePadding]);

  const setFlow = (index: number, raw: string) => {
    const value = Number(raw);
    if (!Number.isFinite(value)) return;
    setFlows((current) =>
      current.map((flow, i) => (i === index ? { ...flow, value: Math.max(1, value) } : flow)),
    );
  };

  return (
    <div className="flex h-full min-h-0 w-full">
      <div ref={containerRef} className="relative min-h-0 min-w-0 flex-1 bg-[#0a0a0f]">
        <svg ref={svgRef} className="block h-full w-full" />
        <div
          ref={tooltipRef}
          className="pointer-events-none absolute z-10 min-w-[9rem] rounded-lg border border-white/10 bg-black/80 px-3 py-2 text-white opacity-0 shadow-lg backdrop-blur"
          role="tooltip"
          aria-live="polite"
        >
          <p ref={tipTitleRef} className="text-[10px] font-medium uppercase tracking-widest text-white/45" />
          <p ref={tipValueRef} className="mt-0.5 text-sm font-medium" />
        </div>
        <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
          <span className="inline-block h-2 w-2 rounded-full bg-orange-400" />
          D3.js · SVG · hover a flow
        </div>
      </div>
      <ControlPanel
        flows={flows}
        totals={totals}
        align={align}
        nodeWidth={nodeWidth}
        nodePadding={nodePadding}
        onFlow={setFlow}
        onAlign={setAlign}
        onNodeWidth={setNodeWidth}
        onNodePadding={setNodePadding}
      />
    </div>
  );
}

function ControlPanel({
  flows,
  totals,
  align,
  nodeWidth,
  nodePadding,
  onFlow,
  onAlign,
  onNodeWidth,
  onNodePadding,
}: {
  flows: Flow[];
  totals: { name: string; value: number }[];
  align: Align;
  nodeWidth: number;
  nodePadding: number;
  onFlow: (index: number, raw: string) => void;
  onAlign: (value: Align) => void;
  onNodeWidth: (value: number) => void;
  onNodePadding: (value: number) => void;
}) {
  return (
    <div role="region" aria-label="Live controls" className="relative z-10 flex h-full min-h-0 w-[min(22rem,40vw)] shrink-0 flex-col border-l border-white/10 bg-black/85 text-white backdrop-blur">
      <div className="shrink-0 border-b border-white/10 px-4 pb-3 pt-[4.75rem]">
        <p className="text-xs font-medium uppercase tracking-widest text-white/50">Live data</p>
        <p className="mt-1 text-[11px] text-white/40">Edit a flow — the ribbons animate</p>
      </div>
      <div className="min-h-0 flex-1 space-y-5 overflow-auto px-4 py-3">
        <section>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-widest text-white/50">Align</p>
          <div className="grid grid-cols-2 gap-2">
            {(["justify", "left", "right", "center"] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => onAlign(value)}
                className={`rounded-full border px-3 py-1 text-xs capitalize ${
                  align === value
                    ? "border-white/30 bg-white/15 text-white"
                    : "border-white/10 bg-black/40 text-white/60"
                }`}
              >
                {value}
              </button>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <Slider label="Node width" value={nodeWidth} min={8} max={28} onChange={onNodeWidth} />
          <Slider label="Node padding" value={nodePadding} min={8} max={36} onChange={onNodePadding} />
        </section>

        <section>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-widest text-white/50">Flows</p>
          <div className="space-y-2">
            {flows.map((flow, index) => (
              <label key={`${flow.source}-${flow.target}`} className="grid grid-cols-[1fr_4.5rem] items-center gap-2">
                <span className="truncate text-xs text-white/70">
                  {flow.source} → {flow.target}
                </span>
                <input
                  type="number"
                  min={1}
                  step={1}
                  inputMode="numeric"
                  aria-label={`${flow.source} to ${flow.target}`}
                  value={flow.value}
                  onChange={(event) => onFlow(index, event.target.value)}
                  onWheel={(event) => event.currentTarget.blur()}
                  className="w-full rounded-md border border-white/10 bg-black/40 px-2 py-1.5 text-center text-sm text-white outline-none focus:border-white/25"
                />
              </label>
            ))}
          </div>
        </section>

        <section>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-widest text-white/50">Totals</p>
          <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-xs">
            {totals.map((item) => (
              <div key={item.name} className="contents">
                <dt className="flex items-center gap-1.5 text-white/50">
                  <span className="h-2 w-2 rounded-full" style={{ background: color(item.name) }} />
                  {item.name}
                </dt>
                <dd className="text-right text-white/85">{item.value}</dd>
              </div>
            ))}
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
