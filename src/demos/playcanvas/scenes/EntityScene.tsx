"use client";

import { useEffect, useRef, useState } from "react";
import * as pc from "playcanvas";
import LiveAside, { Slider, Toggle } from "@/components/LiveAside";
import { attachOrbit } from "@/demos/playcanvas/orbit";
import { prefersReducedMotion } from "@/lib/motion";

class SpinScript extends pc.Script {
  static scriptName = "spin";
  speed = 28;
  update(dt: number) {
    this.entity.rotateLocal(0, this.speed * dt, 0);
  }
}

class OrbitScript extends pc.Script {
  static scriptName = "orbit";
  radius = 2.15;
  speed = 55;
  height = 0.45;
  phase = 0;
  update(dt: number) {
    this.phase += dt * this.speed * pc.math.DEG_TO_RAD;
    this.entity.setLocalPosition(
      Math.cos(this.phase) * this.radius,
      this.height,
      Math.sin(this.phase) * this.radius,
    );
  }
}

type EntitySettings = {
  autoRotate: boolean;
  scripts: boolean;
  orbitSpeed: number;
};

const INITIAL: EntitySettings = { autoRotate: true, scripts: true, orbitSpeed: 55 };

export default function EntityScene() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [backend, setBackend] = useState("initializing…");
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<EntitySettings>({
    ...INITIAL,
    autoRotate: INITIAL.autoRotate && !prefersReducedMotion(),
  });
  const settingsRef = useRef(settings);
  const patch = (next: Partial<EntitySettings>) => setSettings((current) => ({ ...current, ...next }));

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
        app.scene.ambientLight = new pc.Color(0.22, 0.24, 0.32);
        setBackend(device.isWebGPU ? "WebGPU" : "WebGL2");

        const camera = new pc.Entity("camera");
        camera.addComponent("camera", {
          clearColor: new pc.Color(0.04, 0.04, 0.06),
          fov: 45,
        });
        app.root.addChild(camera);
        orbit = attachOrbit(canvas, camera, { target: new pc.Vec3(0, 0.35, 0), distance: 6.2 });

        const keyLight = new pc.Entity("keyLight");
        keyLight.addComponent("light", { type: "directional", color: new pc.Color(1, 1, 1), intensity: 1.4 });
        keyLight.setEulerAngles(48, 28, 0);
        app.root.addChild(keyLight);

        const fillLight = new pc.Entity("fillLight");
        fillLight.addComponent("light", {
          type: "omni",
          color: new pc.Color(0.13, 0.83, 0.93),
          intensity: 0.8,
          range: 12,
        });
        fillLight.setPosition(-3.5, 2.2, -2);
        app.root.addChild(fillLight);

        const pedestalMat = new pc.StandardMaterial();
        pedestalMat.diffuse = new pc.Color(0.12, 0.13, 0.18);
        pedestalMat.useMetalness = true;
        pedestalMat.metalness = 0.35;
        pedestalMat.gloss = 0.4;
        pedestalMat.update();
        const pedestal = new pc.Entity("pedestal");
        pedestal.addComponent("render", { type: "cylinder" });
        pedestal.render!.material = pedestalMat;
        pedestal.setLocalScale(1.6, 0.22, 1.6);
        pedestal.setPosition(0, -0.3, 0);
        app.root.addChild(pedestal);

        const coreMat = new pc.StandardMaterial();
        coreMat.diffuse = new pc.Color(0.39, 0.4, 0.95);
        coreMat.useMetalness = true;
        coreMat.metalness = 0.8;
        coreMat.gloss = 0.78;
        coreMat.update();
        const core = new pc.Entity("core");
        core.addComponent("render", { type: "sphere" });
        core.render!.material = coreMat;
        core.setLocalScale(1.15, 1.15, 1.15);
        core.setPosition(0, 0.55, 0);
        core.addComponent("script");
        core.script!.create(SpinScript);
        app.root.addChild(core);

        const satelliteMat = new pc.StandardMaterial();
        satelliteMat.diffuse = new pc.Color(0.13, 0.83, 0.93);
        satelliteMat.useMetalness = true;
        satelliteMat.metalness = 0.5;
        satelliteMat.gloss = 0.7;
        satelliteMat.update();
        const satellites: Array<{ entity: pc.Entity; script: OrbitScript }> = [];
        for (let i = 0; i < 3; i++) {
          const satellite = new pc.Entity(`satellite-${i}`);
          satellite.addComponent("render", { type: "box" });
          satellite.render!.material = satelliteMat;
          satellite.setLocalScale(0.22, 0.22, 0.22);
          satellite.addComponent("script");
          const instance = satellite.script!.create(OrbitScript) as OrbitScript | null;
          if (instance) {
            instance.phase = (i / 3) * Math.PI * 2;
            instance.radius = 1.7 + i * 0.25;
            instance.height = 0.35 + i * 0.18;
            instance.speed = INITIAL.orbitSpeed * (i % 2 ? -1 : 1);
            satellites.push({ entity: satellite, script: instance });
          }
          app.root.addChild(satellite);
        }

        const floorMaterial = new pc.StandardMaterial();
        floorMaterial.diffuse = new pc.Color(0.07, 0.07, 0.1);
        floorMaterial.useMetalness = true;
        floorMaterial.gloss = 0.08;
        floorMaterial.update();
        const floor = new pc.Entity("floor");
        floor.addComponent("render", { type: "plane" });
        floor.render!.material = floorMaterial;
        floor.setLocalScale(10, 1, 10);
        floor.setPosition(0, -0.42, 0);
        app.root.addChild(floor);

        app.on("update", (dt: number) => {
          const current = settingsRef.current;
          const spin = core.script?.get(SpinScript) as SpinScript | undefined;
          if (spin) spin.enabled = current.scripts;
          for (const satellite of satellites) {
            satellite.script.enabled = current.scripts;
            satellite.script.speed = current.orbitSpeed * (satellite.script.speed < 0 ? -1 : 1);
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
      <LiveAside title="Entities" subtitle="Hierarchy + Script components">
        <Toggle
          label="Auto rotate camera"
          checked={settings.autoRotate}
          onChange={(autoRotate) => patch({ autoRotate })}
        />
        <Toggle
          label="Run scripts"
          checked={settings.scripts}
          onChange={(scripts) => patch({ scripts })}
        />
        <Slider
          label="Orbit speed"
          value={settings.orbitSpeed}
          min={10}
          max={120}
          step={1}
          format={(value) => value.toFixed(0)}
          onChange={(orbitSpeed) => patch({ orbitSpeed })}
        />
        <p className="text-xs text-white/55">
          Core uses a Spin script; the three boxes are child entities with an Orbit script.
        </p>
      </LiveAside>
    </div>
  );
}
