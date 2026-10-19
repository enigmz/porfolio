"use client";

import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";

type Node = { name: string; value?: number; children?: Node[] };

const INITIAL: Node = {
  name: "Traffic",
  children: [
    {
      name: "Organic",
      children: [
        { name: "Blog", value: 4200 },
        { name: "Docs", value: 2100 },
        { name: "Landing", value: 1600 },
      ],
    },
    {
      name: "Paid",
      children: [
        { name: "Search", value: 2800 },
        { name: "Social", value: 1900 },
        { name: "Display", value: 900 },
      ],
    },
    {
      name: "Direct",
      children: [
        { name: "App", value: 2400 },
        { name: "Email", value: 1300 },
      ],
    },
  ],
};

const PALETTE = d3.scaleOrdinal<string, string>([
  "#6366f1",
  "#22d3ee",
  "#f472b6",
  "#f59e0b",
  "#34d399",
]);

const PAD = { top: 72, left: 10, right: 10, bottom: 10 };

function leafKey(d: d3.HierarchyNode<Node>) {
  return `${d.parent?.data.name ?? ""}›${d.data.name}`;
}

export default function Treemap() {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [tree, setTree] = useState<Node>(INITIAL);
  const treeRef = useRef(tree);
  const drawRef = useRef<(animate: boolean) => void>(() => {});
  treeRef.current = tree;

  useEffect(() => {
    const container = containerRef.current;
    const svgEl = svgRef.current;
    if (!container || !svgEl) return;

    const svg = d3.select(svgEl);
    const rootG = svg.append("g");

    const draw = (animate: boolean) => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width < 8 || height < 8) return;
      svg.attr("viewBox", [0, 0, width, height]);
      rootG.attr("transform", `translate(${PAD.left},${PAD.top})`);

      const root = d3
        .hierarchy(treeRef.current)
        .sum((d) => d.value ?? 0)
        .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

      d3.treemap<Node>()
        .size([
          Math.max(1, width - PAD.left - PAD.right),
          Math.max(1, height - PAD.top - PAD.bottom),
        ])
        .paddingInner(3)
        .paddingOuter(6)
        .round(true)(root);

      const leaves = root.leaves() as d3.HierarchyRectangularNode<Node>[];
      const duration = animate ? 450 : 0;

      const cells = rootG
        .selectAll<SVGGElement, d3.HierarchyRectangularNode<Node>>("g.cell")
        .data(leaves, leafKey)
        .join((enter) => {
          const g = enter.append("g").attr("class", "cell");
          g.append("rect").attr("rx", 6).attr("fill-opacity", 0.85);
          g.append("text")
            .attr("class", "name")
            .attr("x", 8)
            .attr("y", 18)
            .attr("fill", "#fff")
            .attr("font-size", 12)
            .attr("font-weight", 600);
          g.append("text")
            .attr("class", "val")
            .attr("x", 8)
            .attr("y", 34)
            .attr("fill", "rgba(255,255,255,0.65)")
            .attr("font-size", 11);
          g.append("title");
          return g;
        });

      cells
        .transition("layout")
        .duration(duration)
        .ease(d3.easeCubicOut)
        .attr("transform", (d) => `translate(${d.x0},${d.y0})`);

      cells
        .select("rect")
        .attr("fill", (d) => PALETTE(d.parent?.data.name ?? d.data.name))
        .transition("layout")
        .duration(duration)
        .ease(d3.easeCubicOut)
        .attr("width", (d) => Math.max(0, d.x1 - d.x0))
        .attr("height", (d) => Math.max(0, d.y1 - d.y0));

      cells
        .select("text.name")
        .text((d) => (d.x1 - d.x0 > 56 ? d.data.name : ""));

      cells
        .select("text.val")
        .text((d) => (d.x1 - d.x0 > 56 && d.y1 - d.y0 > 40 ? `${d.value}` : ""));

      cells.select("title").text((d) => {
        const path = d
          .ancestors()
          .reverse()
          .map((n) => n.data.name)
          .join(" › ");
        return `${path}\n${d.value}`;
      });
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
  }, [tree]);

  const setLeaf = (parent: string, name: string, raw: string) => {
    const value = Number(raw);
    if (!Number.isFinite(value)) return;
    const next = Math.max(0, value);
    setTree((current) => ({
      ...current,
      children: current.children?.map((group) =>
        group.name !== parent
          ? group
          : {
              ...group,
              children: group.children?.map((leaf) =>
                leaf.name === name ? { ...leaf, value: next } : leaf,
              ),
            },
      ),
    }));
  };

  return (
    <div className="flex h-full min-h-0 w-full">
      <div ref={containerRef} className="relative min-h-0 min-w-0 flex-1 bg-[#0a0a0f]">
        <svg ref={svgRef} className="block h-full w-full" />
        <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
          <span className="inline-block h-2 w-2 rounded-full bg-orange-400" />
          D3.js · SVG · hover for path
        </div>
      </div>
      <DataPanel tree={tree} onChange={setLeaf} />
    </div>
  );
}

function DataPanel({
  tree,
  onChange,
}: {
  tree: Node;
  onChange: (parent: string, name: string, raw: string) => void;
}) {
  return (
    <div role="region" aria-label="Live controls" className="relative z-10 flex h-full min-h-0 w-[min(22rem,40vw)] shrink-0 flex-col border-l border-white/10 bg-black/85 text-white backdrop-blur">
      <div className="shrink-0 border-b border-white/10 px-4 pb-3 pt-[4.75rem]">
        <p className="text-xs font-medium uppercase tracking-widest text-white/50">Live data</p>
        <p className="mt-1 text-[11px] text-white/40">Edit a value — the tiles animate to match</p>
      </div>
      <div className="min-h-0 flex-1 overflow-auto px-4 py-3">
        <div className="flex flex-col gap-4">
          {(tree.children ?? []).map((group) => (
            <section key={group.name}>
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-widest text-white/50">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: PALETTE(group.name) }}
                />
                {group.name}
              </p>
              <div className="grid grid-cols-[1fr_5.5rem] items-center gap-x-2 gap-y-2">
                {(group.children ?? []).map((leaf) => (
                  <LeafRow
                    key={leaf.name}
                    parent={group.name}
                    name={leaf.name}
                    value={leaf.value ?? 0}
                    onChange={onChange}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

function LeafRow({
  parent,
  name,
  value,
  onChange,
}: {
  parent: string;
  name: string;
  value: number;
  onChange: (parent: string, name: string, raw: string) => void;
}) {
  return (
    <>
      <span className="text-sm font-medium text-white/80">{name}</span>
      <input
        type="number"
        min={0}
        step={1}
        inputMode="numeric"
        aria-label={`${parent} ${name}`}
        value={value}
        onChange={(event) => onChange(parent, name, event.target.value)}
        onWheel={(event) => event.currentTarget.blur()}
        className="w-full rounded-md border border-white/10 bg-black/40 px-2 py-1.5 text-center text-sm text-white outline-none focus:border-white/25"
      />
    </>
  );
}
