import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DemoShell from "@/components/DemoShell";
import MapboxDemo from "@/demos/mapbox/loader";
import { getDemo, libraries } from "@/demos/registry";

export const dynamicParams = true;

export function generateStaticParams() {
  return libraries.mapbox.demos.map((demo) => ({ demo: demo.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ demo: string }>;
}): Promise<Metadata> {
  const { demo } = await params;
  const meta = getDemo("mapbox", demo);
  if (!meta) return {};
  return {
    title: `${meta.title} · Mapbox`,
    description: meta.description,
  };
}

export default async function MapboxDemoPage({
  params,
}: {
  params: Promise<{ demo: string }>;
}) {
  const { demo } = await params;
  const meta = getDemo("mapbox", demo);
  if (!meta) notFound();

  return (
    <DemoShell
      title={`Mapbox · ${meta.title}`}
      description={meta.description}
      tags={meta.tags}
      docsHref={libraries.mapbox.docsHref}
      docsLabel={libraries.mapbox.docsLabel}
      backHref="/mapbox"
      backLabel="Mapbox demos"
      asideClassName={
        demo === "draw" ? "right-[calc(min(40rem,42vw)+1rem)]" : "right-4"
      }
    >
      <MapboxDemo slug={demo} />
    </DemoShell>
  );
}
