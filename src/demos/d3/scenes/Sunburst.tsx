"use client";

import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";

type Node = { name: string; value?: number; children?: Node[] };
type ArcAngles = { x0: number; x1: number; y0: number; y1: number };
type SliceEl = SVGPathElement & { _current?: ArcAngles };

const INITIAL: Node = {
  name: "Product",
  children: [
    {
      name: "Web",
      children: [
        { name: "Marketing", value: 32 },
        { name: "Docs", value: 18 },
        { name: "App", value: 44 },
      ],
    },
    {
      name: "Mobile",
      children: [
        { name: "iOS", value: 28 },
        { name: "Android", value: 36 },
      ],
    },
    {
      name: "API",
      children: [
        { name: "Public", value: 22 },
        { name: "Partners", value: 14 },
      ],
    },
  ],
};

const COLORS: Record<string, string> = {
  Web: "#6366f1",
  Mobile: "#22d3ee",
  API: "#f472b6",
};

function nodePath(d: d3.HierarchyNode<Node>) {
  return d
    .ancestors()
    .map((n) => n.data.name)
    .reverse();
}

function anglesOf(d: ArcAngles): ArcAngles {
  return { x0: d.x0, x1: d.x1, y0: d.y0, y1: d.y1 };
}

export default function Sunburst() {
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
    const slicesG = rootG.append("g");
    const label = rootG
      .append("text")
      .attr("text-anchor", "middle")
      .attr("fill", "#fff")
      .attr("font-size", 16)
      .attr("font-weight", 600)
      .attr("dy", "-0.2em");
    const caption = rootG
      .append("text")
      .attr("text-anchor", "middle")
      .attr("fill", "rgba(255,255,255,0.5)")
      .attr("font-size", 11)
      .attr("dy", "1.3em");

    let radius = 80;
    let focusPath = [INITIAL.name];
    const partition = d3.partition<Node>().size([2 * Math.PI, 1]);

    const arc = d3
      .arc<ArcAngles>()
      .startAngle((d) => d.x0)
      .endAngle((d) => d.x1)
      .padAngle(0.01)
      .innerRadius((d) => Math.sqrt(d.y0) * radius)
      .outerRadius((d) => Math.sqrt(d.y1) * radius - 2);

    const findFocus = (root: d3.HierarchyRectangularNode<Node>) => {
      let node = root;
      for (const name of focusPath.slice(1)) {
        const next = node.children?.find((child) => child.data.name === name);
        if (!next) break;
        node = next;
      }
      return node;
    };

    const draw = (animate: boolean) => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width < 8 || height < 8) return;
      svg.attr("viewBox", [0, 0, width, height]);
      rootG.attr("transform", `translate(${width / 2},${height / 2})`);
      radius = Math.min(width, height) / 2 - 16;

      const root = partition(
        d3
          .hierarchy(treeRef.current)
          .sum((d) => d.value ?? 0)
          .sort((a, b) => (b.value ?? 0) - (a.value ?? 0)),
      );
      const current = findFocus(root);
      const nodes = root
        .descendants()
        .filter((d) => d.depth > 0) as d3.HierarchyRectangularNode<Node>[];

      const visible = (d: d3.HierarchyRectangularNode<Node>) =>
        d.y0 >= current.y0 && d.x0 >= current.x0 && d.x1 <= current.x1 && d !== current;

      const duration = animate ? 450 : 0;
      const slices = slicesG
        .selectAll<SliceEl, d3.HierarchyRectangularNode<Node>>("path.slice")
        .data(nodes, (d) => nodePath(d).join("›"))
        .join((enter) =>
          enter
            .append("path")
            .attr("class", "slice")
            .style("cursor", "pointer")
            .each(function (d) {
              (this as SliceEl)._current = anglesOf(d);
            }),
        )
        .attr("fill", (d) => COLORS[d.ancestors().reverse()[1]?.data.name ?? d.data.name] ?? "#6366f1")
        .on("click", (_, d) => {
          const target = d.children ? d : (d.parent ?? root);
          focusPath = nodePath(target);
          draw(true);
        });

      slices
        .transition("layout")
        .duration(duration)
        .ease(d3.easeCubicOut)
        .attr("fill-opacity", (d) =>
          visible(d) || d.parent === current || d === current ? 0.9 : 0.15,
        )
        .attrTween("d", function (d) {
          const el = this as SliceEl;
          const interpolate = d3.interpolate(el._current ?? anglesOf(d), anglesOf(d));
          return (t) => {
            const next = interpolate(t);
            el._current = next;
            return arc(next) ?? "";
          };
        });

      label
        .style("cursor", "pointer")
        .text(current.data.name)
        .on("click", () => {
          focusPath = [root.data.name];
          draw(true);
        });
      caption.text(nodePath(current).join(" › "));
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
          D3.js · SVG · click a slice to zoom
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
        <p className="mt-1 text-[11px] text-white/40">Edit a value — the slices animate to match</p>
      </div>
      <div className="min-h-0 flex-1 overflow-auto px-4 py-3">
        <div className="flex flex-col gap-4">
          {(tree.children ?? []).map((group) => (
            <section key={group.name}>
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-widest text-white/50">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: COLORS[group.name] }}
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
