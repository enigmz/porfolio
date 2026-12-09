import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DemoShell from "@/components/DemoShell";
import ThreeDemo from "@/demos/three/loader";
import { demoHasBottomHud, demoHasSidePanel, getDemo, libraries } from "@/demos/registry";

export const dynamicParams = false;

export function generateStaticParams() {
  return libraries.three.demos.map((demo) => ({ demo: demo.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ demo: string }>;
}): Promise<Metadata> {
  const { demo } = await params;
  const meta = getDemo("three", demo);
  if (!meta) return {};
  return {
    title: `${meta.title} · Three.js`,
    description: meta.description,
  };
}

export default async function ThreeDemoPage({
  params,
}: {
  params: Promise<{ demo: string }>;
}) {
  const { demo } = await params;
  const meta = getDemo("three", demo);
  if (!meta) notFound();

  return (
    <DemoShell
      title={`Three.js · ${meta.title}`}
      description={meta.description}
      tags={meta.tags}
      docsHref={libraries.three.docsHref}
      docsLabel={libraries.three.docsLabel}
      backHref="/three"
      backLabel="Three.js demos"
      asideClassName={
        demoHasSidePanel(demo)
          ? "right-[calc(min(22rem,40vw)+1rem)]"
          : demoHasBottomHud(demo)
            ? "bottom-52 right-5"
            : "right-4"
      }
    >
      <ThreeDemo slug={demo} />
    </DemoShell>
  );
}
