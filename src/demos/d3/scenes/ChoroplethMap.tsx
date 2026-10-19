"use client";

import { useEffect, useRef } from "react";
import * as d3 from "d3";
import * as topojson from "topojson-client";
import worldData from "world-atlas/countries-110m.json";
import type { Feature, FeatureCollection, Geometry } from "geojson";

type CountryProps = { name: string };

// Deterministic pseudo-metric per country id, so the map is stable across renders.
function metricFor(id: string | number | undefined): number {
  const s = String(id ?? "0");
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % 101;
}

export default function ChoroplethMap() {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const svgEl = svgRef.current;
    const tooltip = tooltipRef.current;
    const nameEl = nameRef.current;
    if (!container || !svgEl || !tooltip || !nameEl) return;

    const topology = worldData as unknown as Parameters<typeof topojson.feature>[0];
    const featureCollection = topojson.feature(
      topology,
      topology.objects.countries,
    ) as unknown as FeatureCollection<Geometry, CountryProps>;
    const countries = featureCollection.features;

    const color = d3.scaleSequential(d3.interpolateYlOrRd).domain([0, 100]);
    const projection = d3.geoNaturalEarth1();
    const path = d3.geoPath(projection);

    const svg = d3.select(svgEl);
    const mapG = svg.append("g");

    const hideTooltip = () => {
      tooltip.style.opacity = "0";
      nameEl.textContent = "";
    };

    const placeTooltip = (event: PointerEvent) => {
      const bounds = container.getBoundingClientRect();
      const pad = 12;
      const tw = tooltip.offsetWidth;
      const th = tooltip.offsetHeight;
      let x = event.clientX - bounds.left + 16;
      let y = event.clientY - bounds.top + 16;
      if (x + tw > bounds.width - pad) x = event.clientX - bounds.left - tw - 12;
      if (y + th > bounds.height - pad) y = event.clientY - bounds.top - th - 12;
      tooltip.style.left = `${Math.max(pad, x)}px`;
      tooltip.style.top = `${Math.max(pad, y)}px`;
    };

    const showTooltip = (event: PointerEvent, d: Feature<Geometry, CountryProps>) => {
      nameEl.textContent = d.properties?.name ?? "Unknown";
      tooltip.style.opacity = "1";
      placeTooltip(event);
    };

    const draw = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      svg.attr("viewBox", [0, 0, width, height]);
      hideTooltip();

      projection.fitExtent(
        [
          [8, 28],
          [width - 8, height - 8],
        ],
        featureCollection,
      );

      mapG
        .selectAll<SVGPathElement, Feature<Geometry, CountryProps>>("path")
        .data(countries)
        .join("path")
        .attr("d", (d) => path(d))
        .attr("fill", (d) => color(metricFor(d.id)))
        .attr("stroke", "#0a0a0f")
        .attr("stroke-width", 0.4)
        .on("pointerenter", function (event, d) {
          d3.select(this).attr("stroke", "#ffffff").attr("stroke-width", 1).raise();
          showTooltip(event, d);
        })
        .on("pointermove", (event) => placeTooltip(event))
        .on("pointerleave", function (event) {
          d3.select(this).attr("stroke", "#0a0a0f").attr("stroke-width", 0.4);
          const next = event.relatedTarget as Node | null;
          if (next && mapG.node()?.contains(next)) return;
          hideTooltip();
        });
    };

    draw();
    const resizeObserver = new ResizeObserver(draw);
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      svg.selectAll("*").remove();
    };
  }, []);

  return (
    <div ref={containerRef} className="relative h-full w-full bg-[#0a0a0f]">
      <svg ref={svgRef} className="block h-full w-full" />
      <div
        ref={tooltipRef}
        className="pointer-events-none absolute z-10 min-w-[8rem] rounded-lg border border-white/10 bg-black/80 px-3 py-2 text-white opacity-0 shadow-lg backdrop-blur"
        role="tooltip"
        aria-live="polite"
      >
        <p className="text-[10px] font-medium uppercase tracking-widest text-white/45">Country</p>
        <p ref={nameRef} className="mt-0.5 text-sm font-medium" />
      </div>
      <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
        <span className="inline-block h-2 w-2 rounded-full bg-orange-400" />
        D3.js · SVG · d3-geo
      </div>
    </div>
  );
}
