"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArcRotateCamera,
  Color3,
  Color4,
  Engine,
  HemisphericLight,
  MeshBuilder,
  PBRMaterial,
  PointLight,
  Scene,
  Vector3,
  WebGPUEngine,
  type AbstractEngine,
} from "@babylonjs/core";

/**
 * Babylon.js demo that boots a WebGPUEngine when supported and gracefully
 * falls back to the classic WebGL2 Engine otherwise.
 */
export default function MetalTorus() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [backend, setBackend] = useState<string>("initializing…");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let engine: AbstractEngine | null = null;
    let scene: Scene | null = null;
    let disposed = false;

    const createScene = (activeEngine: AbstractEngine) => {
      const s = new Scene(activeEngine);
      s.clearColor = new Color4(0.04, 0.04, 0.06, 1);

      const camera = new ArcRotateCamera(
        "camera",
        Math.PI / 3,
        Math.PI / 2.6,
        7,
        Vector3.Zero(),
        s,
      );
      camera.attachControl(canvas, true);
      camera.wheelPrecision = 40;
      camera.lowerRadiusLimit = 4;
      camera.upperRadiusLimit = 14;

      const hemi = new HemisphericLight("hemi", new Vector3(0, 1, 0), s);
      hemi.intensity = 0.6;
      hemi.diffuse = new Color3(0.6, 0.7, 1);

      const point = new PointLight("point", new Vector3(-5, 4, -3), s);
      point.diffuse = new Color3(0.13, 0.83, 0.93);
      point.intensity = 60;

      const knot = MeshBuilder.CreateTorusKnot(
        "knot",
        { radius: 1, tube: 0.32, radialSegments: 220, tubularSegments: 40 },
        s,
      );
      const knotMaterial = new PBRMaterial("knotMat", s);
      knotMaterial.albedoColor = new Color3(0.39, 0.4, 0.95);
      knotMaterial.metallic = 0.85;
      knotMaterial.roughness = 0.18;
      knot.material = knotMaterial;

      const floor = MeshBuilder.CreateDisc("floor", { radius: 6, tessellation: 64 }, s);
      floor.rotation.x = Math.PI / 2;
      floor.position.y = -2;
      const floorMaterial = new PBRMaterial("floorMat", s);
      floorMaterial.albedoColor = new Color3(0.07, 0.07, 0.1);
      floorMaterial.metallic = 0.1;
      floorMaterial.roughness = 0.9;
      floor.material = floorMaterial;

      s.onBeforeRenderObservable.add(() => {
        const delta = activeEngine.getDeltaTime() / 1000;
        knot.rotation.x += delta * 0.3;
        knot.rotation.y += delta * 0.45;
      });

      return s;
    };

    const onResize = () => engine?.resize();

    const init = async () => {
      try {
        const webgpuSupported = await WebGPUEngine.IsSupportedAsync;

        if (disposed) return;

        if (webgpuSupported) {
          const webgpu = new WebGPUEngine(canvas, { antialias: true });
          await webgpu.initAsync();
          engine = webgpu;
          setBackend("WebGPU");
        } else {
          engine = new Engine(canvas, true);
          setBackend("WebGL2");
        }

        if (disposed) {
          engine.dispose();
          return;
        }

        scene = createScene(engine);
        engine.runRenderLoop(() => scene?.render());
        window.addEventListener("resize", onResize);
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "Failed to init engine");
      }
    };

    init();

    return () => {
      disposed = true;
      window.removeEventListener("resize", onResize);
      scene?.dispose();
      engine?.dispose();
    };
  }, []);

  return (
    <div className="relative h-full w-full">
      <canvas ref={canvasRef} className="block h-full w-full outline-none" />
      <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
        <span className="inline-block h-2 w-2 rounded-full bg-amber-400" />
        Babylon.js · {error ? "error" : backend}
      </div>
    </div>
  );
}
