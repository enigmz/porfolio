"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArcRotateCamera,
  Color3,
  Color4,
  DirectionalLight,
  Engine,
  HemisphericLight,
  MaterialPluginBase,
  MeshBuilder,
  PBRMaterial,
  Scene,
  ShaderLanguage,
  Vector3,
  WebGPUEngine,
  type AbstractEngine,
  type MaterialDefines,
  type UniformBuffer,
} from "@babylonjs/core";
import MaterialPanel from "@/demos/material-lab/MaterialPanel";
import { washFromHex, WATER_WASH_GLSL, WATER_WASH_WGSL, type Rgb } from "@/demos/material-lab/colorWash";
import {
  INITIAL_MATERIAL_SETTINGS,
  colorFromHex,
  type MaterialSettings,
} from "@/demos/material-lab/config";
import { prefersReducedMotion } from "@/lib/motion";

class WaterAlbedoPlugin extends MaterialPluginBase {
  from: Rgb = { r: 0.5, g: 0.55, b: 0.97 };
  to: Rgb = { r: 0.5, g: 0.55, b: 0.97 };
  progress = 1;
  time = 0;

  constructor(material: PBRMaterial) {
    super(material, "WaterAlbedo", 210, { WATER_ALBEDO: false }, true, true);
  }

  override isCompatible() {
    return true;
  }

  override prepareDefines(defines: MaterialDefines) {
    defines["WATER_ALBEDO"] = true;
  }

  override getUniforms() {
    return {
      ubo: [
        { name: "waterFrom", size: 3, type: "vec3" },
        { name: "waterTo", size: 3, type: "vec3" },
        { name: "waterProgress", size: 1, type: "float" },
        { name: "waterTime", size: 1, type: "float" },
      ],
    };
  }

  override bindForSubMesh(uniformBuffer: UniformBuffer) {
    uniformBuffer.updateFloat3("waterFrom", this.from.r, this.from.g, this.from.b);
    uniformBuffer.updateFloat3("waterTo", this.to.r, this.to.g, this.to.b);
    uniformBuffer.updateFloat("waterProgress", this.progress);
    uniformBuffer.updateFloat("waterTime", this.time);
  }

  override getCustomCode(shaderType: string, shaderLanguage?: ShaderLanguage) {
    if (shaderType !== "fragment") return null;
    if (shaderLanguage === ShaderLanguage.WGSL) {
      return {
        CUSTOM_FRAGMENT_DEFINITIONS: WATER_WASH_WGSL,
        CUSTOM_FRAGMENT_BEFORE_LIGHTS: `
          surfaceAlbedo = mix(uniforms.waterFrom, uniforms.waterTo, waterWash(fragmentInputs.vPositionW, uniforms.waterProgress, uniforms.waterTime));
        `,
      };
    }
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: WATER_WASH_GLSL,
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: `
        surfaceAlbedo = mix(waterFrom, waterTo, waterWash(vPositionW, waterProgress, waterTime));
      `,
    };
  }
}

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
        scene.createDefaultEnvironment({ createGround: false, createSkybox: false });

        const camera = new ArcRotateCamera("camera", Math.PI / 3, Math.PI / 2.5, 6, new Vector3(0, 0.2, 0), scene);
        camera.attachControl(canvas, true);
        camera.lowerRadiusLimit = 3;
        camera.upperRadiusLimit = 12;
        camera.wheelPrecision = 40;
        camera.useAutoRotationBehavior = settingsRef.current.autoRotate;
        if (camera.autoRotationBehavior) camera.autoRotationBehavior.idleRotationSpeed = 0.28;

        const hemi = new HemisphericLight("hemi", new Vector3(0, 1, 0), scene);
        hemi.intensity = 0.9;
        const key = new DirectionalLight("key", new Vector3(-0.4, -1, -0.3), scene);
        key.intensity = 1.6;

        const material = new PBRMaterial("shared", scene);
        material.metallic = settingsRef.current.metalness;
        material.roughness = settingsRef.current.roughness;
        material.albedoColor = Color3.White();
        const washPlugin = new WaterAlbedoPlugin(material);
        const wash = washFromHex(settingsRef.current.color);

        const ball = MeshBuilder.CreateSphere("ball", { diameter: 1.7, segments: 48 }, scene);
        ball.position.y = 0.15;
        ball.material = material;
        const cube = MeshBuilder.CreateBox("cube", { size: 0.55 }, scene);
        cube.position.set(-1.45, -0.12, 0.2);
        cube.material = material;
        const ring = MeshBuilder.CreateTorus("ring", { diameter: 0.84, thickness: 0.24, tessellation: 48 }, scene);
        ring.position.set(1.45, 0.05, -0.15);
        ring.rotation.x = Math.PI / 2.4;
        ring.material = material;

        const floor = MeshBuilder.CreateDisc("floor", { radius: 4, tessellation: 64 }, scene);
        floor.rotation.x = Math.PI / 2;
        floor.position.y = -0.4;
        const floorMat = new PBRMaterial("floor", scene);
        floorMat.albedoColor = new Color3(0.07, 0.07, 0.1);
        floorMat.metallic = 0.08;
        floorMat.roughness = 0.92;
        floor.material = floorMat;

        scene.onBeforeRenderObservable.add(() => {
          const current = settingsRef.current;
          wash.setTarget(colorFromHex(current.color));
          wash.update(scene!.getEngine().getDeltaTime() / 1000);
          washPlugin.from = wash.from;
          washPlugin.to = wash.to;
          washPlugin.progress = wash.progress;
          washPlugin.time = wash.time;
          material.metallic = current.metalness;
          material.roughness = current.roughness;
          scene!.environmentIntensity = current.envIntensity;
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
      <MaterialPanel settings={settings} onChange={patch} />
    </div>
  );
}
