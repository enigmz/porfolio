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

  useEffect(() => {
    const container = containerRef.current;
    const svgEl = svgRef.current;
    if (!container || !svgEl) return;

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
    const caption = svg
      .append("text")
      .attr("fill", "rgba(255,255,255,0.8)")
      .attr("font-size", 12)
      .attr("x", 12)
      .attr("y", 20)
      .text("Hover a country");

    const draw = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      svg.attr("viewBox", [0, 0, width, height]);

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
        .on("mouseover", function (_, d) {
          d3.select(this).attr("stroke", "#ffffff").attr("stroke-width", 1).raise();
          caption.text(`${d.properties?.name ?? "—"} — index ${metricFor(d.id)}`);
        })
        .on("mouseout", function () {
          d3.select(this).attr("stroke", "#0a0a0f").attr("stroke-width", 0.4);
          caption.text("Hover a country");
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
      <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
        <span className="inline-block h-2 w-2 rounded-full bg-orange-400" />
        D3.js · SVG · d3-geo
      </div>
    </div>
  );
}
