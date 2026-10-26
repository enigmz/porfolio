"use client";

import { useEffect, useRef, useState } from "react";
import * as pc from "playcanvas";
import GltfPanel from "@/demos/gltf/GltfPanel";
import LoadOverlay from "@/demos/gltf/LoadOverlay";
import type { GltfSettings } from "@/demos/gltf/config";
import type { ModelViewerSpec } from "@/demos/gltf/spec";
import { attachOrbit } from "@/demos/playcanvas/orbit";
import { prefersReducedMotion } from "@/lib/motion";

export default function ModelScene({ spec }: { spec: ModelViewerSpec }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [backend, setBackend] = useState("initializing…");
  const [status, setStatus] = useState(spec.href ? "Loading model…" : "No model file yet");
  const [progress, setProgress] = useState<number | null>(spec.href ? 0 : null);
  const [error, setError] = useState<string | null>(null);
  const [clips, setClips] = useState<string[]>([]);
  const [clip, setClip] = useState("");
  const [settings, setSettings] = useState<GltfSettings>({
    ...spec.initial,
    autoRotate: spec.initial.autoRotate && !prefersReducedMotion(),
  });
  const settingsRef = useRef(settings);
  const clipRef = useRef(clip);
  const patch = (next: Partial<GltfSettings>) => setSettings((current) => ({ ...current, ...next }));

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    clipRef.current = clip;
  }, [clip]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const href = spec.href;
    if (!canvas || !href) return;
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
        app.scene.exposure = settingsRef.current.exposure;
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
          intensity: settingsRef.current.lightIntensity,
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

        let floor: pc.Entity | null = null;
        if (!spec.hideFloor) {
          const floorMaterial = new pc.StandardMaterial();
          floorMaterial.diffuse = new pc.Color(0.07, 0.07, 0.1);
          floorMaterial.useMetalness = true;
          floorMaterial.metalness = 0.08;
          floorMaterial.gloss = 0.08;
          floorMaterial.update();
          floor = new pc.Entity("floor");
          floor.addComponent("render", { type: "plane" });
          floor.render!.material = floorMaterial;
          floor.setLocalScale(8, 1, 8);
          app.root.addChild(floor);
        }

        const asset = new pc.Asset("gltf-model", "container", { url: href });
        app.assets.add(asset);
        await new Promise<void>((resolve, reject) => {
          asset.ready(() => resolve());
          asset.on("error", (message: string) => reject(new Error(message || "GLB load failed")));
          if (spec.showProgress) {
            asset.on("progress", (loaded: number, total?: number) => {
              if (typeof total === "number" && total > 0) {
                setProgress(loaded / total);
                setStatus(`Loading ${(loaded / 1e6).toFixed(1)} / ${(total / 1e6).toFixed(1)} MB`);
              } else if (loaded >= 0 && loaded <= 1) {
                setProgress(loaded);
              }
            });
          }
          app!.assets.load(asset);
        });
        if (disposed) return;

        const resource = asset.resource as pc.ContainerResource;
        const entity = resource.instantiateRenderEntity({
          castShadows: true,
        });
        app.root.addChild(entity);
        entity.syncHierarchy();

        const aabb = new pc.BoundingBox();
        let hasAabb = false;
        for (const render of entity.findComponents("render") as pc.RenderComponent[]) {
          for (const instance of render.meshInstances) {
            instance.castShadow = true;
            instance.receiveShadow = true;
            instance.cull = false;
            instance.skinInstance?.updateMatrices(instance.node, 0);
            if (!hasAabb) {
              aabb.copy(instance.aabb);
              hasAabb = true;
            } else {
              aabb.add(instance.aabb);
            }
          }
        }
        const span = Math.max(aabb.halfExtents.x, aabb.halfExtents.y, aabb.halfExtents.z, 0.0005) * 2;
        const scale = spec.fitSpan / span;
        entity.setLocalScale(scale, scale, scale);
        entity.setPosition(-aabb.center.x * scale, -aabb.center.y * scale, -aabb.center.z * scale);
        entity.syncHierarchy();

        const fitted = new pc.BoundingBox();
        let fittedReady = false;
        for (const render of entity.findComponents("render") as pc.RenderComponent[]) {
          for (const instance of render.meshInstances) {
            instance.skinInstance?.updateMatrices(instance.node, 0);
            if (!fittedReady) {
              fitted.copy(instance.aabb);
              fittedReady = true;
            } else {
              fitted.add(instance.aabb);
            }
          }
        }
        const radius = Math.max(fitted.halfExtents.x, fitted.halfExtents.y, fitted.halfExtents.z, 0.4) * 1.8;
        orbit = attachOrbit(canvas, camera, {
          target: fitted.center,
          distance: radius * (spec.siteFraming ? 1.4 : 2.1),
          minDistance: radius * (spec.siteFraming ? 0.2 : 0.25),
          maxDistance: radius * (spec.siteFraming ? 5 : 8),
          yaw: spec.siteFraming ? 0.55 : 0.7,
          pitch: spec.siteFraming ? 0.78 : 0.42,
          autoRotateSpeed: spec.siteFraming ? 4 : 8,
        });
        floor?.setPosition(fitted.center.x, fitted.center.y - fitted.halfExtents.y - 0.001, fitted.center.z);
        if (camera.camera) {
          camera.camera.nearClip = Math.max(radius / 120, 0.02);
          camera.camera.farClip = Math.max(radius * 40, 40);
        }

        let activeClip = "";
        if (spec.enableClips && resource.animations.length) {
          entity.addComponent("anim", { activate: true });
          const names: string[] = [];
          for (const animation of resource.animations) {
            const track = animation.resource as pc.AnimTrack;
            const name = track?.name || animation.name;
            names.push(name);
            entity.anim?.assignAnimation(name, track);
          }
          const idle = names.find((name) => /idle/i.test(name)) ?? names[0];
          entity.anim?.baseLayer?.play(idle);
          activeClip = idle;
          setClips(names);
          setClip(idle);
          clipRef.current = idle;
        }

        setProgress(1);
        setStatus("Ready");

        app.on("update", (dt: number) => {
          const current = settingsRef.current;
          const nextClip = clipRef.current;
          if (spec.enableClips && nextClip && nextClip !== activeClip && entity.anim?.baseLayer) {
            entity.anim.baseLayer.play(nextClip);
            activeClip = nextClip;
          }
          app!.scene.exposure = current.exposure;
          app!.scene.skyboxIntensity = current.envIntensity;
          if (keyLight.light) {
            keyLight.light.intensity = current.lightIntensity;
            keyLight.light.castShadows = current.shadows;
          }
          orbit?.update(dt, current.autoRotate);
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
  }, [spec]);

  const loading = Boolean(spec.href) && !error && status !== "Ready";

  return (
    <div className="flex h-full min-h-0 w-full">
      <div className="relative min-h-0 min-w-0 flex-1 bg-[#0a0a0f]">
        <canvas ref={canvasRef} className="block h-full w-full outline-none" />
        {!spec.href ? (
          <div className="absolute inset-0 flex items-center justify-center px-6">
            <p className="max-w-sm text-center text-sm text-white/60">{spec.waitingBody}</p>
          </div>
        ) : null}
        {spec.showProgress && loading ? (
          <LoadOverlay label={spec.loadLabel ?? "Loading model…"} progress={progress} />
        ) : null}
        <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
          <span className="inline-block h-2 w-2 rounded-full bg-fuchsia-400" />
          PlayCanvas · {error ? "error" : backend}
        </div>
      </div>
      <GltfPanel
        spec={spec}
        settings={settings}
        onChange={patch}
        status={status}
        progress={progress}
        clips={spec.enableClips ? clips : undefined}
        clip={clip}
        onClipChange={setClip}
      />
    </div>
  );
}
