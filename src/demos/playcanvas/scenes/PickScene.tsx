"use client";

import { useEffect, useRef, useState } from "react";
import * as pc from "playcanvas";
import PickPanel from "@/demos/pick-scene/PickPanel";
import {
  INITIAL_PICK_SETTINGS,
  PICK_PARTS,
  type PickSettings,
} from "@/demos/pick-scene/config";
import { attachOrbit } from "@/demos/playcanvas/orbit";
import { prefersReducedMotion } from "@/lib/motion";

function colorFromHex(hex: number) {
  return new pc.Color(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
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
    const mount = canvas.parentElement;
    if (!mount) return;
    let app: pc.Application | null = null;
    let disposed = false;
    let resizeObserver: ResizeObserver | null = null;
    let orbit: ReturnType<typeof attachOrbit> | null = null;
    const detachers: Array<() => void> = [];

    const resize = () => {
      if (!app) return;
      app.resizeCanvas(Math.max(1, mount.clientWidth), Math.max(1, mount.clientHeight));
    };

    const init = async () => {
      try {
        const device = await pc.createGraphicsDevice(canvas, {
          deviceTypes: [pc.DEVICETYPE_WEBGPU],
          antialias: true,
        });
        device.maxPixelRatio = Math.min(window.devicePixelRatio, 2);
        if (disposed) {
          device.destroy();
          return;
        }
        app = new pc.Application(canvas, { graphicsDevice: device });
        app.setCanvasFillMode(pc.FILLMODE_NONE);
        app.setCanvasResolution(pc.RESOLUTION_AUTO);
        app.scene.ambientLight = new pc.Color(0.28, 0.3, 0.38);
        setBackend(device.isWebGPU ? "WebGPU" : "WebGL2");

        const camera = new pc.Entity("camera");
        camera.addComponent("camera", {
          clearColor: new pc.Color(0.04, 0.04, 0.06),
          fov: 45,
        });
        app.root.addChild(camera);
        orbit = attachOrbit(canvas, camera, { target: new pc.Vec3(0, 0.35, 0), distance: 6.4 });

        const keyLight = new pc.Entity("key");
        keyLight.addComponent("light", { type: "directional", intensity: 1.5 });
        keyLight.setEulerAngles(50, 30, 0);
        app.root.addChild(keyLight);

        const group = new pc.Entity("assembly");
        app.root.addChild(group);
        const parts: Array<{ entity: pc.Entity; rest: pc.Vec3; id: string; label: string; material: pc.StandardMaterial }> = [];

        for (const part of PICK_PARTS) {
          const entity = new pc.Entity(part.id);
          const type =
            part.kind === "sphere"
              ? "sphere"
              : part.kind === "box"
                ? "box"
                : part.kind === "cylinder"
                  ? "cylinder"
                  : "torus";
          entity.addComponent("render", { type });
          const material = new pc.StandardMaterial();
          material.diffuse = colorFromHex(part.color);
          material.useMetalness = true;
          material.metalness = 0.45;
          material.gloss = 0.65;
          material.update();
          entity.render!.material = material;
          entity.setLocalScale(...part.scale);
          entity.setLocalPosition(...part.position);
          if (part.rotation) {
            entity.setLocalEulerAngles(
              part.rotation[0] * pc.math.RAD_TO_DEG,
              part.rotation[1] * pc.math.RAD_TO_DEG,
              part.rotation[2] * pc.math.RAD_TO_DEG,
            );
          }
          group.addChild(entity);
          parts.push({
            entity,
            rest: new pc.Vec3(...part.position),
            id: part.id,
            label: part.label,
            material,
          });
        }

        const floorMaterial = new pc.StandardMaterial();
        floorMaterial.diffuse = new pc.Color(0.07, 0.07, 0.1);
        floorMaterial.useMetalness = true;
        floorMaterial.gloss = 0.08;
        floorMaterial.update();
        const floor = new pc.Entity("floor");
        floor.addComponent("render", { type: "plane" });
        floor.render!.material = floorMaterial;
        floor.setLocalScale(9, 1, 9);
        floor.setPosition(0, -0.35, 0);
        app.root.addChild(floor);

        let pointerDown: { x: number; y: number } | null = null;
        const onDown = (event: PointerEvent) => {
          pointerDown = { x: event.clientX, y: event.clientY };
        };
        const onUp = (event: PointerEvent) => {
          if (!pointerDown || !camera.camera) return;
          const dx = event.clientX - pointerDown.x;
          const dy = event.clientY - pointerDown.y;
          pointerDown = null;
          if (dx * dx + dy * dy > 16) return;
          const rect = canvas.getBoundingClientRect();
          const x = event.clientX - rect.left;
          const y = event.clientY - rect.top;
          const start = camera.camera.screenToWorld(x, y, camera.camera.nearClip);
          const end = camera.camera.screenToWorld(x, y, camera.camera.farClip);
          const dir = new pc.Vec3().sub2(end, start).normalize();
          const ray = new pc.Ray(start, dir);
          let best: (typeof parts)[number] | null = null;
          let bestDist = Infinity;
          const hit = new pc.Vec3();
          for (const part of parts) {
            for (const instance of part.entity.render?.meshInstances ?? []) {
              if (!instance.aabb.intersectsRay(ray, hit)) continue;
              const dist = hit.distance(start);
              if (dist < bestDist) {
                bestDist = dist;
                best = part;
              }
            }
          }
          if (!best) return;
          selectedRef.current = best.id;
          setSelected(best.label);
        };
        canvas.addEventListener("pointerdown", onDown);
        canvas.addEventListener("pointerup", onUp);
        detachers.push(() => {
          canvas.removeEventListener("pointerdown", onDown);
          canvas.removeEventListener("pointerup", onUp);
        });

        app.on("update", (dt: number) => {
          const current = settingsRef.current;
          const explode = current.explode * 1.35;
          for (const part of parts) {
            const dir = part.rest.clone();
            if (dir.lengthSq() < 1e-6) dir.set(0, 1, 0);
            else dir.normalize();
            part.entity.setLocalPosition(
              part.rest.x + dir.x * explode,
              part.rest.y + dir.y * explode,
              part.rest.z + dir.z * explode,
            );
            const lit = selectedRef.current === part.id;
            part.material.emissive = lit ? new pc.Color(0.22, 0.26, 0.34) : new pc.Color(0, 0, 0);
            part.material.update();
          }
          orbit?.update(dt, current.autoRotate);
        });

        resize();
        app.start();
        resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(mount);
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "Failed to init device");
      }
    };

    init();
    return () => {
      disposed = true;
      resizeObserver?.disconnect();
      detachers.forEach((detach) => detach());
      orbit?.dispose();
      app?.destroy();
    };
  }, []);

  return (
    <div className="flex h-full min-h-0 w-full">
      <div className="relative min-h-0 min-w-0 flex-1 bg-[#0a0a0f]">
        <canvas ref={canvasRef} className="block h-full w-full outline-none" />
        <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
          <span className="inline-block h-2 w-2 rounded-full bg-fuchsia-400" />
          PlayCanvas · {error ? "error" : backend}
        </div>
      </div>
      <PickPanel settings={settings} onChange={patch} selected={selected} />
    </div>
  );
}
