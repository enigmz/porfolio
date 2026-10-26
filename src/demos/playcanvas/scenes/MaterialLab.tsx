"use client";

import { useEffect, useRef, useState } from "react";
import * as pc from "playcanvas";
import MaterialPanel from "@/demos/material-lab/MaterialPanel";
import { washFromHex, WATER_WASH_GLSL, WATER_WASH_WGSL } from "@/demos/material-lab/colorWash";
import {
  INITIAL_MATERIAL_SETTINGS,
  colorFromHex,
  type MaterialSettings,
} from "@/demos/material-lab/config";
import { attachOrbit } from "@/demos/playcanvas/orbit";
import { prefersReducedMotion } from "@/lib/motion";

export default function MaterialLab() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [backend, setBackend] = useState("initializing…");
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<MaterialSettings>({
    ...INITIAL_MATERIAL_SETTINGS,
    autoRotate: INITIAL_MATERIAL_SETTINGS.autoRotate && !prefersReducedMotion(),
  });
  const settingsRef = useRef(settings);
  const patch = (next: Partial<MaterialSettings>) => setSettings((current) => ({ ...current, ...next }));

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
        setBackend(device.isWebGPU ? "WebGPU" : "WebGL2");

        const camera = new pc.Entity("camera");
        camera.addComponent("camera", {
          clearColor: new pc.Color(0.04, 0.04, 0.06),
          fov: 45,
        });
        app.root.addChild(camera);
        orbit = attachOrbit(canvas, camera, { target: new pc.Vec3(0, 0.2, 0), distance: 6 });

        const keyLight = new pc.Entity("key");
        keyLight.addComponent("light", { type: "directional", intensity: 1.6 });
        keyLight.setEulerAngles(50, 30, 0);
        app.root.addChild(keyLight);

        const wash = washFromHex(settingsRef.current.color);
        const material = new pc.StandardMaterial();
        material.useMetalness = true;
        material.metalness = settingsRef.current.metalness;
        material.gloss = 1 - settingsRef.current.roughness;
        material.shaderChunksVersion = "2.8";
        material.getShaderChunks(pc.SHADERLANGUAGE_GLSL).set(
          "diffusePS",
          `
uniform vec3 waterFrom;
uniform vec3 waterTo;
uniform float waterProgress;
uniform float waterTime;
${WATER_WASH_GLSL}
void getAlbedo() {
  dAlbedo = mix(waterFrom, waterTo, waterWash(vPositionW, waterProgress, waterTime));
}
`,
        );
        material.getShaderChunks(pc.SHADERLANGUAGE_WGSL).set(
          "diffusePS",
          `
uniform waterFrom: vec3f;
uniform waterTo: vec3f;
uniform waterProgress: f32;
uniform waterTime: f32;
${WATER_WASH_WGSL}
fn getAlbedo() {
  dAlbedo = mix(uniform.waterFrom, uniform.waterTo, waterWash(vPositionW, uniform.waterProgress, uniform.waterTime));
}
`,
        );
        material.update();

        const ball = new pc.Entity("ball");
        ball.addComponent("render", { type: "sphere" });
        ball.render!.material = material;
        ball.setLocalScale(1.7, 1.7, 1.7);
        ball.setPosition(0, 0.15, 0);
        app.root.addChild(ball);

        const cube = new pc.Entity("cube");
        cube.addComponent("render", { type: "box" });
        cube.render!.material = material;
        cube.setLocalScale(0.55, 0.55, 0.55);
        cube.setPosition(-1.45, -0.12, 0.2);
        app.root.addChild(cube);

        const ring = new pc.Entity("ring");
        ring.addComponent("render", { type: "torus" });
        ring.render!.material = material;
        ring.setLocalScale(0.85, 0.85, 0.85);
        ring.setPosition(1.45, 0.05, -0.15);
        ring.setLocalEulerAngles(90 / 2.4, 0, 0);
        app.root.addChild(ring);

        const floorMaterial = new pc.StandardMaterial();
        floorMaterial.diffuse = new pc.Color(0.07, 0.07, 0.1);
        floorMaterial.useMetalness = true;
        floorMaterial.metalness = 0.08;
        floorMaterial.gloss = 0.08;
        floorMaterial.update();
        const floor = new pc.Entity("floor");
        floor.addComponent("render", { type: "plane" });
        floor.render!.material = floorMaterial;
        floor.setLocalScale(8, 1, 8);
        floor.setPosition(0, -0.4, 0);
        app.root.addChild(floor);

        let lastMetal = settingsRef.current.metalness;
        let lastRough = settingsRef.current.roughness;
        app.on("update", (dt: number) => {
          const current = settingsRef.current;
          wash.setTarget(colorFromHex(current.color));
          wash.update(dt);
          material.setParameter("waterFrom", [wash.from.r, wash.from.g, wash.from.b]);
          material.setParameter("waterTo", [wash.to.r, wash.to.g, wash.to.b]);
          material.setParameter("waterProgress", wash.progress);
          material.setParameter("waterTime", wash.time);
          if (current.metalness !== lastMetal || current.roughness !== lastRough) {
            material.metalness = current.metalness;
            material.gloss = 1 - current.roughness;
            material.update();
            lastMetal = current.metalness;
            lastRough = current.roughness;
          }
          const ambient = 0.2 + current.envIntensity * 0.22;
          app!.scene.ambientLight.set(ambient, ambient, ambient + 0.04);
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
      <MaterialPanel settings={settings} onChange={patch} />
    </div>
  );
}
