import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DemoShell from "@/components/DemoShell";
import BabylonDemo from "@/demos/babylon/loader";
import { demoHasSidePanel, getDemo, libraries } from "@/demos/registry";

export const dynamicParams = false;

export function generateStaticParams() {
  return libraries.babylon.demos.map((demo) => ({ demo: demo.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ demo: string }>;
}): Promise<Metadata> {
  const { demo } = await params;
  const meta = getDemo("babylon", demo);
  if (!meta) return {};
  return {
    title: `${meta.title} · Babylon.js`,
    description: meta.description,
  };
}

export default async function BabylonDemoPage({
  params,
}: {
  params: Promise<{ demo: string }>;
}) {
  const { demo } = await params;
  const meta = getDemo("babylon", demo);
  if (!meta) notFound();

  return (
    <DemoShell
      title={`Babylon.js · ${meta.title}`}
      description={meta.description}
      tags={meta.tags}
      docsHref={libraries.babylon.docsHref}
      docsLabel={libraries.babylon.docsLabel}
      backHref="/babylon"
      backLabel="Babylon.js demos"
      asideClassName={demoHasSidePanel(demo) ? "right-[calc(min(22rem,40vw)+1rem)]" : "right-4"}
    >
      <BabylonDemo slug={demo} />
    </DemoShell>
  );
}
