"use client";

import { useEffect, useRef, useState } from "react";
import * as pc from "playcanvas";
import LoadOverlay from "@/demos/gltf/LoadOverlay";
import { attachOrbit } from "@/demos/playcanvas/orbit";
import MaterialListPanel from "@/demos/washing-machine/MaterialListPanel";
import {
  INITIAL_WASHING_MACHINE_SETTINGS,
  PLAYCANVAS_WASHER_ORBIT,
  WASHING_MACHINE_FIT_SPAN,
  WASHING_MACHINE_HREF,
  colorFromHex,
  isGroundMaterial,
  orbitMoved,
  preferredMaterial,
  rgbToHex,
  type CameraOrbit,
  type MaterialEdit,
  type WashingMachineSettings,
} from "@/demos/washing-machine/config";
import { prefersReducedMotion } from "@/lib/motion";

function snapshotMaterial(material: pc.StandardMaterial): MaterialEdit {
  return {
    color: rgbToHex(material.diffuse.r, material.diffuse.g, material.diffuse.b),
    metalness: material.metalness,
    roughness: 1 - material.gloss,
    opacity: material.opacity,
    emissive: material.emissiveIntensity,
  };
}

type OriginalLook = { emissive: pc.Color };

function applyEdit(material: pc.StandardMaterial, original: OriginalLook, edit: MaterialEdit) {
  const rgb = colorFromHex(edit.color);
  material.diffuse.set(rgb.r, rgb.g, rgb.b);
  material.useMetalness = true;
  material.metalness = edit.metalness;
  material.gloss = 1 - edit.roughness;
  material.opacity = edit.opacity;
  if (edit.emissive <= 0) {
    material.emissive.set(0, 0, 0);
    material.emissiveIntensity = 0;
  } else {
    const glow = original.emissive.r + original.emissive.g + original.emissive.b;
    if (glow > 0) material.emissive.copy(original.emissive);
    else material.emissive.set(1, 1, 1);
    material.emissiveIntensity = edit.emissive;
  }
  material.update();
}

export default function WashingMachine() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [backend, setBackend] = useState("initializing…");
  const [status, setStatus] = useState("Loading model…");
  const [progress, setProgress] = useState<number | null>(0);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<WashingMachineSettings>({
    ...INITIAL_WASHING_MACHINE_SETTINGS,
    autoRotate: INITIAL_WASHING_MACHINE_SETTINGS.autoRotate && !prefersReducedMotion(),
    playAnimation: INITIAL_WASHING_MACHINE_SETTINGS.playAnimation && !prefersReducedMotion(),
  });
  const settingsRef = useRef(settings);
  const originalsRef = useRef<Record<string, MaterialEdit>>({});
  const [cameraOrbit, setCameraOrbit] = useState<CameraOrbit>(PLAYCANVAS_WASHER_ORBIT);
  const cameraOrbitRef = useRef(cameraOrbit);
  const orbitApi = useRef<{
    read: () => CameraOrbit;
    write: (patch: Partial<CameraOrbit>) => void;
  } | null>(null);

  const patch = (next: Partial<WashingMachineSettings>) =>
    setSettings((current) => ({ ...current, ...next }));
  const onSelect = (selected: string) => patch({ selected });
  const onPatchMaterial = (name: string, next: Partial<MaterialEdit>) =>
    setSettings((current) => ({
      ...current,
      materials: {
        ...current.materials,
        [name]: { ...current.materials[name], ...next },
      },
    }));
  const onResetMaterial = (name: string) => {
    const original = originalsRef.current[name];
    if (original) onPatchMaterial(name, original);
  };
  const onCameraChange = (next: Partial<CameraOrbit>) => {
    patch({ autoRotate: false });
    orbitApi.current?.write(next);
    setCameraOrbit((current) => ({ ...current, ...next }));
  };

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    cameraOrbitRef.current = cameraOrbit;
  }, [cameraOrbit]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const mount = canvas.parentElement;
    if (!mount) return;

    let app: pc.Application | null = null;
    let orbit: ReturnType<typeof attachOrbit> | null = null;
    let disposed = false;
    let resizeObserver: ResizeObserver | null = null;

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
        app.scene.ambientLight = new pc.Color(0.42, 0.44, 0.52);
        app.scene.skyboxIntensity = settingsRef.current.envIntensity;
        setBackend(device.isWebGPU ? "WebGPU" : "WebGL2");

        const camera = new pc.Entity("camera");
        camera.addComponent("camera", {
          clearColor: new pc.Color(0.04, 0.04, 0.06),
          fov: 45,
          nearClip: 0.05,
          farClip: 80,
        });
        app.root.addChild(camera);

        const keyLight = new pc.Entity("keyLight");
        keyLight.addComponent("light", {
          type: "directional",
          color: new pc.Color(1, 1, 1),
          intensity: 1.8,
          castShadows: true,
          shadowResolution: 2048,
        });
        keyLight.setEulerAngles(50, 30, 0);
        app.root.addChild(keyLight);

        const fillLight = new pc.Entity("fillLight");
        fillLight.addComponent("light", {
          type: "directional",
          color: new pc.Color(0.55, 0.62, 0.85),
          intensity: 0.65,
          castShadows: false,
        });
        fillLight.setEulerAngles(-20, -140, 0);
        app.root.addChild(fillLight);

        const asset = new pc.Asset("washing-machine", "container", { url: WASHING_MACHINE_HREF });
        app.assets.add(asset);
        await new Promise<void>((resolve, reject) => {
          asset.ready(() => resolve());
          asset.on("error", (message: string) => reject(new Error(message || "GLB load failed")));
          asset.on("progress", (loaded: number, total?: number) => {
            if (typeof total === "number" && total > 0) {
              setProgress(loaded / total);
              setStatus(`Loading ${(loaded / 1e6).toFixed(1)} / ${(total / 1e6).toFixed(1)} MB`);
            } else if (loaded >= 0 && loaded <= 1) {
              setProgress(loaded);
            }
          });
          app!.assets.load(asset);
        });
        if (disposed) return;

        const resource = asset.resource as pc.ContainerResource;
        const entity = resource.instantiateRenderEntity({ castShadows: true });
        app.root.addChild(entity);
        entity.syncHierarchy();

        const grouped = new Map<string, pc.StandardMaterial[]>();
        const originals = new Map<string, OriginalLook>();
        const aabb = new pc.BoundingBox();
        let hasAabb = false;
        for (const render of entity.findComponents("render") as pc.RenderComponent[]) {
          for (const instance of render.meshInstances) {
            instance.castShadow = true;
            instance.receiveShadow = true;
            instance.cull = false;
            const skipGround = isGroundMaterial((instance.material as pc.StandardMaterial | undefined)?.name ?? "");
            if (!skipGround) {
              if (!hasAabb) {
                aabb.copy(instance.aabb);
                hasAabb = true;
              } else {
                aabb.add(instance.aabb);
              }
            }
            const material = instance.material as pc.StandardMaterial | undefined;
            if (!material) continue;
            const name = material.name || `material-${grouped.size + 1}`;
            const bucket = grouped.get(name) ?? [];
            if (!bucket.includes(material)) bucket.push(material);
            grouped.set(name, bucket);
            if (!originals.has(name)) {
              originals.set(name, { emissive: new pc.Color().copy(material.emissive) });
            }
          }
        }

        const names = [...grouped.keys()];
        const edits: Record<string, MaterialEdit> = {};
        for (const name of names) {
          const sample = grouped.get(name)?.[0];
          if (!sample) continue;
          edits[name] = snapshotMaterial(sample);
        }
        originalsRef.current = edits;
        const selected = preferredMaterial(names);
        settingsRef.current = { ...settingsRef.current, selected, materials: edits };
        setSettings((current) => ({ ...current, selected, materials: edits }));

        const span = Math.max(aabb.halfExtents.x, aabb.halfExtents.y, aabb.halfExtents.z, 0.0005) * 2;
        const scale = WASHING_MACHINE_FIT_SPAN / span;
        entity.setLocalScale(scale, scale, scale);
        entity.setPosition(-aabb.center.x * scale, -aabb.center.y * scale, -aabb.center.z * scale);
        entity.syncHierarchy();

        const fitted = new pc.BoundingBox();
        let fittedReady = false;
        for (const render of entity.findComponents("render") as pc.RenderComponent[]) {
          for (const instance of render.meshInstances) {
            if (isGroundMaterial((instance.material as pc.StandardMaterial | undefined)?.name ?? "")) continue;
            if (!fittedReady) {
              fitted.copy(instance.aabb);
              fittedReady = true;
            } else {
              fitted.add(instance.aabb);
            }
          }
        }
        if (camera.camera) {
          camera.camera.nearClip = Math.max(PLAYCANVAS_WASHER_ORBIT.radius / 120, 0.02);
          camera.camera.farClip = Math.max(PLAYCANVAS_WASHER_ORBIT.radius * 40, 40);
        }
        orbit = attachOrbit(canvas, camera, {
          target: fitted.center.clone(),
          distance: PLAYCANVAS_WASHER_ORBIT.radius,
          minDistance: 0.15,
          maxDistance: 20,
          yaw: PLAYCANVAS_WASHER_ORBIT.alpha,
          pitch: PLAYCANVAS_WASHER_ORBIT.beta,
        });
        orbitApi.current = {
          read: () => orbit!.getOrbit(),
          write: (next) => orbit!.setOrbit(next),
        };
        orbitApi.current.write(PLAYCANVAS_WASHER_ORBIT);
        setCameraOrbit(PLAYCANVAS_WASHER_ORBIT);

        if (resource.animations.length) {
          entity.addComponent("anim", { activate: true });
          const track = resource.animations[0].resource as pc.AnimTrack;
          const clipName = track?.name || resource.animations[0].name || "Animation";
          entity.anim?.assignAnimation(clipName, track);
          entity.anim?.baseLayer?.play(clipName);
        }

        setProgress(1);
        setStatus("Ready");

        const lastApplied = new Map<string, string>();
        app.on("update", (dt: number) => {
          const current = settingsRef.current;
          for (const [name, materials] of grouped) {
            const edit = current.materials[name];
            const original = originals.get(name);
            if (!edit || !original) continue;
            const signature = `${edit.color}:${edit.metalness}:${edit.roughness}:${edit.opacity}:${edit.emissive}`;
            if (lastApplied.get(name) === signature) continue;
            lastApplied.set(name, signature);
            for (const material of materials) applyEdit(material, original, edit);
          }
          if (entity.anim?.baseLayer) {
            entity.anim.baseLayer.playing = current.playAnimation;
          }
          const ambient = 0.28 + current.envIntensity * 0.22;
          app!.scene.ambientLight.set(ambient, ambient, ambient + 0.04);
          app!.scene.skyboxIntensity = current.envIntensity;
          orbit?.update(dt, current.autoRotate);
          const nextOrbit = orbitApi.current?.read();
          if (nextOrbit && orbitMoved(cameraOrbitRef.current, nextOrbit)) {
            cameraOrbitRef.current = nextOrbit;
            setCameraOrbit(nextOrbit);
          }
        });

        resize();
        app.start();
        resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(mount);
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "Failed to load model");
        setStatus("Could not load GLB");
        setProgress(null);
      }
    };

    init();

    return () => {
      disposed = true;
      resizeObserver?.disconnect();
      orbit?.dispose();
      app?.destroy();
    };
  }, []);

  const loading = !error && status !== "Ready";

  return (
    <div className="flex h-full min-h-0 w-full">
      <div className="relative min-h-0 min-w-0 flex-1 bg-[#0a0a0f]">
        <canvas ref={canvasRef} className="block h-full w-full outline-none" />
        {loading ? <LoadOverlay label="Loading washing machine…" progress={progress} /> : null}
        <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
          <span className="inline-block h-2 w-2 rounded-full bg-fuchsia-400" />
          PlayCanvas · {error ? "error" : backend}
        </div>
      </div>
      <MaterialListPanel
        settings={settings}
        status={error ?? status}
        progress={progress}
        onChange={patch}
        onSelect={onSelect}
        onPatchMaterial={onPatchMaterial}
        onResetMaterial={onResetMaterial}
        camera={cameraOrbit}
        onCameraChange={onCameraChange}
      />
    </div>
  );
}
