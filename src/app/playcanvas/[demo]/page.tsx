import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DemoShell from "@/components/DemoShell";
import PlayCanvasDemo from "@/demos/playcanvas/loader";
import { demoHasSidePanel, getDemo, libraries } from "@/demos/registry";

export const dynamicParams = false;

export function generateStaticParams() {
  return libraries.playcanvas.demos.map((demo) => ({ demo: demo.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ demo: string }>;
}): Promise<Metadata> {
  const { demo } = await params;
  const meta = getDemo("playcanvas", demo);
  if (!meta) return {};
  return {
    title: `${meta.title} · PlayCanvas`,
    description: meta.description,
  };
}

export default async function PlayCanvasDemoPage({
  params,
}: {
  params: Promise<{ demo: string }>;
}) {
  const { demo } = await params;
  const meta = getDemo("playcanvas", demo);
  if (!meta) notFound();

  return (
    <DemoShell
      title={`PlayCanvas · ${meta.title}`}
      description={meta.description}
      tags={meta.tags}
      docsHref={libraries.playcanvas.docsHref}
      docsLabel={libraries.playcanvas.docsLabel}
      backHref="/playcanvas"
      backLabel="PlayCanvas demos"
      asideClassName={demoHasSidePanel(demo) ? "right-[calc(min(22rem,40vw)+1rem)]" : "right-4"}
    >
      <PlayCanvasDemo slug={demo} />
    </DemoShell>
  );
}
