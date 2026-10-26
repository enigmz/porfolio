"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArcRotateCamera,
  Color3,
  Color4,
  DirectionalLight,
  Engine,
  GlowLayer,
  HemisphericLight,
  MeshBuilder,
  PBRMaterial,
  Scene,
  Vector3,
  WebGPUEngine,
  type AbstractEngine,
} from "@babylonjs/core";
import LiveAside, { Slider, Toggle } from "@/components/LiveAside";
import { prefersReducedMotion } from "@/lib/motion";

type GlowSettings = {
  intensity: number;
  blur: number;
  autoRotate: boolean;
};

const INITIAL: GlowSettings = { intensity: 1.1, blur: 32, autoRotate: true };

export default function GlowLayerDemo() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [backend, setBackend] = useState("initializing…");
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<GlowSettings>({
    ...INITIAL,
    autoRotate: INITIAL.autoRotate && !prefersReducedMotion(),
  });
  const settingsRef = useRef(settings);
  const patch = (next: Partial<GlowSettings>) => setSettings((current) => ({ ...current, ...next }));

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let engine: AbstractEngine | null = null;
    let scene: Scene | null = null;
    let disposed = false;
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

        scene = new Scene(engine);
        scene.clearColor = new Color4(0.02, 0.02, 0.04, 1);

        const camera = new ArcRotateCamera("camera", Math.PI / 3, Math.PI / 2.45, 7.5, Vector3.Zero(), scene);
        camera.attachControl(canvas, true);
        camera.lowerRadiusLimit = 4;
        camera.upperRadiusLimit = 14;
        camera.wheelPrecision = 40;
        camera.useAutoRotationBehavior = settingsRef.current.autoRotate;
        if (camera.autoRotationBehavior) camera.autoRotationBehavior.idleRotationSpeed = 0.22;

        const hemi = new HemisphericLight("hemi", new Vector3(0, 1, 0), scene);
        hemi.intensity = 0.35;
        const key = new DirectionalLight("key", new Vector3(-0.3, -1, -0.2), scene);
        key.intensity = 0.45;

        const knotMat = new PBRMaterial("knot", scene);
        knotMat.albedoColor = new Color3(0.08, 0.07, 0.2);
        knotMat.emissiveColor = new Color3(0.39, 0.4, 0.95);
        knotMat.metallic = 0.2;
        knotMat.roughness = 0.4;
        const knot = MeshBuilder.CreateTorusKnot("knot", { radius: 0.7, tube: 0.22, radialSegments: 128, tubularSegments: 32 }, scene);
        knot.material = knotMat;

        const ringMat = new PBRMaterial("ring", scene);
        ringMat.albedoColor = new Color3(0.02, 0.12, 0.14);
        ringMat.emissiveColor = new Color3(0.13, 0.83, 0.93);
        const ring = MeshBuilder.CreateTorus("ring", { diameter: 3.1, thickness: 0.08, tessellation: 64 }, scene);
        ring.rotation.x = Math.PI / 2;
        ring.material = ringMat;

        for (let i = 0; i < 5; i++) {
          const barMat = new PBRMaterial(`bar-${i}`, scene);
          barMat.albedoColor = new Color3(0.06, 0.06, 0.08);
          barMat.emissiveColor = i % 2 ? new Color3(0.96, 0.62, 0.04) : new Color3(0.96, 0.25, 0.37);
          const bar = MeshBuilder.CreateBox(`bar-${i}`, { width: 0.12, height: 1.6, depth: 0.12 }, scene);
          const angle = (i / 5) * Math.PI * 2;
          bar.position.set(Math.cos(angle) * 2.1, -0.3, Math.sin(angle) * 2.1);
          bar.material = barMat;
        }

        const floor = MeshBuilder.CreateDisc("floor", { radius: 5, tessellation: 64 }, scene);
        floor.rotation.x = Math.PI / 2;
        floor.position.y = -1.1;
        const floorMat = new PBRMaterial("floor", scene);
        floorMat.albedoColor = new Color3(0.04, 0.04, 0.07);
        floorMat.roughness = 0.9;
        floor.material = floorMat;

        const glow = new GlowLayer("glow", scene, { blurKernelSize: INITIAL.blur });
        glow.intensity = INITIAL.intensity;

        scene.onBeforeRenderObservable.add(() => {
          const current = settingsRef.current;
          glow.intensity = current.intensity;
          glow.blurKernelSize = current.blur;
          camera.useAutoRotationBehavior = current.autoRotate;
          knot.rotation.y += scene!.getEngine().getDeltaTime() * 0.00025;
        });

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
    <div className="flex h-full min-h-0 w-full">
      <div className="relative min-h-0 min-w-0 flex-1 bg-[#05050a]">
        <canvas ref={canvasRef} className="block h-full w-full outline-none" />
        <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
          <span className="inline-block h-2 w-2 rounded-full bg-amber-400" />
          Babylon.js · {error ? "error" : backend}
        </div>
      </div>
      <LiveAside title="Glow layer" subtitle="Babylon GlowLayer on emissive meshes">
        <Toggle
          label="Auto rotate"
          checked={settings.autoRotate}
          onChange={(autoRotate) => patch({ autoRotate })}
        />
        <Slider
          label="Intensity"
          value={settings.intensity}
          min={0}
          max={2.4}
          step={0.05}
          onChange={(intensity) => patch({ intensity })}
        />
        <Slider
          label="Blur"
          value={settings.blur}
          min={8}
          max={64}
          step={1}
          format={(value) => value.toFixed(0)}
          onChange={(blur) => patch({ blur })}
        />
        <p className="text-xs text-white/55">
          Emissive knot, ring and bars are collected by GlowLayer — a Babylon-specific post effect.
        </p>
      </LiveAside>
    </div>
  );
}
