import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DemoShell from "@/components/DemoShell";
import D3Demo from "@/demos/d3/loader";
import { getDemo, libraries } from "@/demos/registry";

export const dynamicParams = false;

export function generateStaticParams() {
  return libraries.d3.demos.map((demo) => ({ demo: demo.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ demo: string }>;
}): Promise<Metadata> {
  const { demo } = await params;
  const meta = getDemo("d3", demo);
  if (!meta) return {};
  return {
    title: `${meta.title} · D3.js`,
    description: meta.description,
  };
}

export default async function D3DemoPage({
  params,
}: {
  params: Promise<{ demo: string }>;
}) {
  const { demo } = await params;
  const meta = getDemo("d3", demo);
  if (!meta) notFound();

  return (
    <DemoShell
      title={`D3.js · ${meta.title}`}
      description={meta.description}
      tags={meta.tags}
      docsHref={libraries.d3.docsHref}
      docsLabel={libraries.d3.docsLabel}
      backHref="/d3"
      backLabel="D3.js demos"
      asideClassName={
        demo === "stacked-bar" ||
        demo === "treemap" ||
        demo === "sunburst" ||
        demo === "hexbin" ||
        demo === "histogram-box" ||
        demo === "scatter-plot" ||
        demo === "multi-line" ||
        demo === "sankey" ||
        demo === "canvas-scatter" ||
        demo === "gantt" ||
        demo === "waterfall" ||
        demo === "funnel" ||
        demo === "parallel-coordinates"
          ? "right-[calc(min(22rem,40vw)+1rem)]"
          : "right-4"
      }
    >
      <D3Demo slug={demo} />
    </DemoShell>
  );
}
