import type { Metadata } from "next";
import DemoShell from "@/components/DemoShell";
import ThreeSceneClient from "@/components/canvas/ThreeSceneClient";

export const metadata: Metadata = {
  title: "Three.js · WebGPU demo",
  description: "Three.js scene running on the WebGPURenderer with WebGL2 fallback.",
};

export default function ThreePage() {
  return (
    <DemoShell
      title="Three.js"
      description="WebGPURenderer · automatic WebGL2 fallback"
      docsHref="https://threejs.org/docs/"
      docsLabel="Three.js docs"
    >
      <ThreeSceneClient />
    </DemoShell>
  );
}
