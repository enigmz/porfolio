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
  PointerEventTypes,
  Scene,
  Vector3,
  WebGPUEngine,
  type AbstractEngine,
  type AbstractMesh,
} from "@babylonjs/core";
import PickPanel from "@/demos/pick-scene/PickPanel";
import {
  INITIAL_PICK_SETTINGS,
  PICK_PARTS,
  type PickSettings,
} from "@/demos/pick-scene/config";
import { prefersReducedMotion } from "@/lib/motion";

function hexColor(hex: number) {
  return new Color3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
}

export default function PickScene() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [backend, setBackend] = useState("initializing…");
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState("");
  const [settings, setSettings] = useState<PickSettings>({
    ...INITIAL_PICK_SETTINGS,
    autoRotate: INITIAL_PICK_SETTINGS.autoRotate && !prefersReducedMotion(),
  });
  const settingsRef = useRef(settings);
  const selectedRef = useRef("");
  const patch = (next: Partial<PickSettings>) => setSettings((current) => ({ ...current, ...next }));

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
        scene.clearColor = new Color4(0.04, 0.04, 0.06, 1);

        const camera = new ArcRotateCamera("camera", Math.PI / 3, Math.PI / 2.5, 6.5, new Vector3(0, 0.35, 0), scene);
        camera.attachControl(canvas, true);
        camera.lowerRadiusLimit = 3.5;
        camera.upperRadiusLimit = 14;
        camera.wheelPrecision = 40;
        camera.panningSensibility = 0;
        camera.useAutoRotationBehavior = settingsRef.current.autoRotate;
        if (camera.autoRotationBehavior) camera.autoRotationBehavior.idleRotationSpeed = 0.25;

        const hemi = new HemisphericLight("hemi", new Vector3(0, 1, 0), scene);
        hemi.intensity = 0.95;
        const key = new DirectionalLight("key", new Vector3(-0.4, -1, -0.25), scene);
        key.intensity = 1.5;

        const parts: Array<{ mesh: AbstractMesh; rest: Vector3; id: string; label: string; material: PBRMaterial }> = [];
        for (const part of PICK_PARTS) {
          const mesh =
            part.kind === "sphere"
              ? MeshBuilder.CreateSphere(part.id, { diameter: 1, segments: 24 }, scene)
              : part.kind === "box"
                ? MeshBuilder.CreateBox(part.id, { size: 1 }, scene)
                : part.kind === "cylinder"
                  ? MeshBuilder.CreateCylinder(part.id, { height: 1, diameter: 2, tessellation: 24 }, scene)
                  : MeshBuilder.CreateTorus(part.id, { diameter: 1.44, thickness: 0.18, tessellation: 48 }, scene);
          mesh.position.set(...part.position);
          if (part.rotation) mesh.rotation.set(...part.rotation);
          mesh.scaling.set(...part.scale);
          const material = new PBRMaterial(`${part.id}-mat`, scene);
          material.albedoColor = hexColor(part.color);
          material.metallic = 0.45;
          material.roughness = 0.35;
          mesh.material = material;
          parts.push({
            mesh,
            rest: mesh.position.clone(),
            id: part.id,
            label: part.label,
            material,
          });
        }

        const floor = MeshBuilder.CreateDisc("floor", { radius: 4.5, tessellation: 64 }, scene);
        floor.rotation.x = Math.PI / 2;
        floor.position.y = -0.35;
        const floorMat = new PBRMaterial("floor", scene);
        floorMat.albedoColor = new Color3(0.07, 0.07, 0.1);
        floorMat.metallic = 0.08;
        floorMat.roughness = 0.92;
        floor.material = floorMat;
        floor.isPickable = false;

        let pointerDown: { x: number; y: number } | null = null;
        scene.onPointerObservable.add((info) => {
          if (info.type === PointerEventTypes.POINTERDOWN && info.event) {
            pointerDown = { x: info.event.clientX, y: info.event.clientY };
          }
          if (info.type !== PointerEventTypes.POINTERUP || !pointerDown || !info.event) return;
          const dx = info.event.clientX - pointerDown.x;
          const dy = info.event.clientY - pointerDown.y;
          pointerDown = null;
          if (dx * dx + dy * dy > 16) return;
          const hit = scene!.pick(scene!.pointerX, scene!.pointerY, (mesh) =>
            parts.some((part) => part.mesh === mesh),
          );
          if (!hit?.pickedMesh) return;
          const part = parts.find((item) => item.mesh === hit.pickedMesh);
          if (!part) return;
          selectedRef.current = part.id;
          setSelected(part.label);
        });

        scene.onBeforeRenderObservable.add(() => {
          const current = settingsRef.current;
          const explode = current.explode * 1.35;
          for (const part of parts) {
            const dir = part.rest.lengthSquared() < 1e-6 ? new Vector3(0, 1, 0) : part.rest.clone().normalize();
            part.mesh.position.copyFrom(part.rest).addInPlace(dir.scale(explode));
            part.material.emissiveColor =
              selectedRef.current === part.id ? new Color3(0.22, 0.26, 0.34) : Color3.Black();
          }
          camera.useAutoRotationBehavior = current.autoRotate;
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
      <div className="relative min-h-0 min-w-0 flex-1 bg-[#0a0a0f]">
        <canvas ref={canvasRef} className="block h-full w-full outline-none" />
        <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
          <span className="inline-block h-2 w-2 rounded-full bg-amber-400" />
          Babylon.js · {error ? "error" : backend}
        </div>
      </div>
      <PickPanel settings={settings} onChange={patch} selected={selected} />
    </div>
  );
}
