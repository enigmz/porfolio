import type { Metadata } from "next";
import DemoShell from "@/components/DemoShell";
import BabylonSceneClient from "@/components/canvas/BabylonSceneClient";

export const metadata: Metadata = {
  title: "Babylon.js · WebGPU demo",
  description: "Babylon.js scene running on the WebGPUEngine with WebGL2 fallback.",
};

export default function BabylonPage() {
  return (
    <DemoShell
      title="Babylon.js"
      description="WebGPUEngine · automatic WebGL2 fallback"
      docsHref="https://doc.babylonjs.com/"
      docsLabel="Babylon.js docs"
    >
      <BabylonSceneClient />
    </DemoShell>
  );
}
