"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArcRotateCamera,
  Color3,
  Color4,
  DirectionalLight,
  Engine,
  HemisphericLight,
  MeshBuilder,
  PBRMaterial,
  PointLight,
  Scene,
  Vector3,
  WebGPUEngine,
  type AbstractEngine,
  type AbstractMesh,
} from "@babylonjs/core";

const SIDE = 24;
const SPACING = 0.55;

/**
 * A grid of hardware-instanced cubes animated by a travelling sine wave,
 * rendered through the WebGPUEngine (WebGL2 fallback).
 */
export default function WaveField() {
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
        -Math.PI / 2,
        Math.PI / 3,
        20,
        Vector3.Zero(),
        s,
      );
      camera.attachControl(canvas, true);
      camera.wheelPrecision = 20;
      camera.lowerRadiusLimit = 8;
      camera.upperRadiusLimit = 40;
      camera.useAutoRotationBehavior = true;

      const hemi = new HemisphericLight("hemi", new Vector3(0, 1, 0), s);
      hemi.intensity = 0.7;
      hemi.diffuse = new Color3(0.6, 0.7, 1);

      const key = new DirectionalLight("key", new Vector3(-0.5, -1, -0.3), s);
      key.intensity = 2.5;

      const point = new PointLight("point", new Vector3(-6, 5, -6), s);
      point.diffuse = new Color3(0.13, 0.83, 0.93);
      point.intensity = 80;

      const material = new PBRMaterial("cubeMat", s);
      material.albedoColor = new Color3(0.3, 0.45, 0.9);
      material.metallic = 0.6;
      material.roughness = 0.35;

      const base = MeshBuilder.CreateBox("cube", { size: 0.35 }, s);
      base.material = material;

      const half = (SIDE - 1) / 2;
      const cells: { mesh: AbstractMesh; x: number; z: number; d: number }[] = [];

      let index = 0;
      for (let xi = 0; xi < SIDE; xi++) {
        for (let zi = 0; zi < SIDE; zi++) {
          const x = (xi - half) * SPACING;
          const z = (zi - half) * SPACING;
          const d = Math.hypot(x, z);
          const mesh = index === 0 ? base : base.createInstance(`cube${index}`);
          mesh.position.x = x;
          mesh.position.z = z;
          cells.push({ mesh, x, z, d });
          index++;
        }
      }

      s.onBeforeRenderObservable.add(() => {
        const t = (performance.now() / 1000) * 2.2;
        for (const cell of cells) {
          cell.mesh.position.y = Math.sin(cell.d * 1.1 - t) * 0.8;
        }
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
