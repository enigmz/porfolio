import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DemoShell from "@/components/DemoShell";
import LeafletDemo from "@/demos/leaflet/loader";
import { getDemo, libraries } from "@/demos/registry";

export const dynamicParams = true;

export function generateStaticParams() {
  return libraries.leaflet.demos.map((demo) => ({ demo: demo.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ demo: string }>;
}): Promise<Metadata> {
  const { demo } = await params;
  const meta = getDemo("leaflet", demo);
  if (!meta) return {};
  return {
    title: `${meta.title} · Leaflet`,
    description: meta.description,
  };
}

export default async function LeafletDemoPage({
  params,
}: {
  params: Promise<{ demo: string }>;
}) {
  const { demo } = await params;
  const meta = getDemo("leaflet", demo);
  if (!meta) notFound();

  return (
    <DemoShell
      title={`Leaflet · ${meta.title}`}
      description={meta.description}
      tags={meta.tags}
      docsHref={libraries.leaflet.docsHref}
      docsLabel={libraries.leaflet.docsLabel}
      backHref="/leaflet"
      backLabel="Leaflet demos"
      asideClassName={
        demo === "draw" ? "right-[calc(min(40rem,42vw)+1rem)]" : "right-4"
      }
    >
      <LeafletDemo slug={demo} />
    </DemoShell>
  );
}
