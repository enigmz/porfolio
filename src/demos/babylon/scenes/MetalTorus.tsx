"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArcRotateCamera,
  Color3,
  Color4,
  DirectionalLight,
  Engine,
  HemisphericLight,
  LoadAssetContainerAsync,
  PBRMaterial,
  Scene,
  ShadowGenerator,
  TransformNode,
  Vector3,
  WebGPUEngine,
  type AbstractEngine,
} from "@babylonjs/core";
import {
  GLTFLoaderAnimationStartMode,
  RegisterGLTFFileLoader,
} from "@babylonjs/loaders/glTF/glTFFileLoader";
import { RegisterGLTF2Loader } from "@babylonjs/loaders/glTF/2.0/glTFLoader";
import "@babylonjs/loaders/glTF/2.0/Extensions/KHR_materials_specular";
import "@babylonjs/loaders/glTF/2.0/Extensions/KHR_materials_ior";
import "@babylonjs/loaders/glTF/2.0/Extensions/KHR_materials_emissive_strength";
import LoadOverlay from "@/demos/gltf/LoadOverlay";
import MaterialListPanel from "@/demos/washing-machine/MaterialListPanel";
import {
  BABYLON_WASHER_ORBIT,
  INITIAL_WASHING_MACHINE_SETTINGS,
  WASHING_MACHINE_FIT_SPAN,
  WASHING_MACHINE_HREF,
  colorFromHex,
  isGroundMaterial,
  orbitMoved,
  preferredMaterial,
  wrapAlpha,
  rgbToHex,
  type CameraOrbit,
  type MaterialEdit,
  type WashingMachineSettings,
} from "@/demos/washing-machine/config";
import { prefersReducedMotion } from "@/lib/motion";

function washerBounds(meshes: { material?: { name?: string } | null; computeWorldMatrix: (force: boolean) => void; refreshBoundingInfo: (applySkeleton: boolean, applyMorph: boolean) => void; getBoundingInfo: () => { boundingBox: { minimumWorld: Vector3; maximumWorld: Vector3 } } }[]) {
  let min: Vector3 | null = null;
  let max: Vector3 | null = null;
  for (const mesh of meshes) {
    if (isGroundMaterial(mesh.material?.name ?? "")) continue;
    mesh.computeWorldMatrix(true);
    mesh.refreshBoundingInfo(true, true);
    const box = mesh.getBoundingInfo().boundingBox;
    if (!min || !max) {
      min = box.minimumWorld.clone();
      max = box.maximumWorld.clone();
    } else {
      min.minimizeInPlace(box.minimumWorld);
      max.maximizeInPlace(box.maximumWorld);
    }
  }
  return min && max ? { min, max } : null;
}

function snapshotMaterial(material: PBRMaterial): MaterialEdit {
  const albedo = material.albedoColor;
  return {
    color: rgbToHex(albedo.r, albedo.g, albedo.b),
    metalness: material.metallic ?? 0,
    roughness: material.roughness ?? 1,
    opacity: material.alpha,
    emissive: material.emissiveIntensity,
  };
}

type OriginalLook = {
  emissive: Color3;
  transparencyMode: number | null;
};

function applyEdit(material: PBRMaterial, original: OriginalLook, edit: MaterialEdit) {
  const rgb = colorFromHex(edit.color);
  material.albedoColor = new Color3(rgb.r, rgb.g, rgb.b);
  material.metallic = edit.metalness;
  material.roughness = edit.roughness;
  material.alpha = edit.opacity;
  if (edit.opacity < 0.999) {
    material.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND;
  } else {
    material.transparencyMode = original.transparencyMode;
  }
  if (edit.emissive <= 0) {
    material.emissiveColor = Color3.Black();
    material.emissiveIntensity = 0;
  } else {
    const glow = original.emissive.r + original.emissive.g + original.emissive.b;
    material.emissiveColor = glow > 0 ? original.emissive.clone() : Color3.White();
    material.emissiveIntensity = edit.emissive;
  }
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
  const [cameraOrbit, setCameraOrbit] = useState<CameraOrbit>(BABYLON_WASHER_ORBIT);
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

    let engine: AbstractEngine | null = null;
    let scene: Scene | null = null;
    let disposed = false;
    const onContextMenu = (event: Event) => event.preventDefault();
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
        scene.environmentIntensity = settingsRef.current.envIntensity;
        scene.createDefaultEnvironment({ createGround: false, createSkybox: false });

        RegisterGLTFFileLoader();
        RegisterGLTF2Loader();

        const camera = new ArcRotateCamera("camera", Math.PI / 2.7, Math.PI / 2.55, 4, Vector3.Zero(), scene);
        camera.attachControl(canvas, true, false);
        camera.wheelPrecision = 50;
        camera.panningSensibility = 80;
        canvas.addEventListener("contextmenu", onContextMenu);
        camera.useAutoRotationBehavior = settingsRef.current.autoRotate;
        if (camera.autoRotationBehavior) camera.autoRotationBehavior.idleRotationSpeed = 0.25;

        const hemi = new HemisphericLight("hemi", new Vector3(0, 1, 0), scene);
        hemi.intensity = 1.15;
        hemi.diffuse = new Color3(0.85, 0.88, 1);
        hemi.groundColor = new Color3(0.18, 0.14, 0.12);

        const key = new DirectionalLight("key", new Vector3(-0.45, -1, -0.35), scene);
        key.position = new Vector3(4, 8, 5);
        key.intensity = 1.6;
        key.shadowEnabled = true;
        const shadows = new ShadowGenerator(2048, key);
        shadows.useBlurExponentialShadowMap = true;
        shadows.blurKernel = 32;

        const container = await LoadAssetContainerAsync(WASHING_MACHINE_HREF, scene, {
          pluginExtension: ".glb",
          onProgress: (event) => {
            if (!event.lengthComputable || !event.total) return;
            setProgress(event.loaded / event.total);
            setStatus(`Loading ${(event.loaded / 1e6).toFixed(1)} / ${(event.total / 1e6).toFixed(1)} MB`);
          },
          pluginOptions: {
            gltf: {
              alwaysComputeBoundingBox: true,
              animationStartMode: GLTFLoaderAnimationStartMode.NONE,
            },
          },
        });
        if (disposed) return;
        container.addAllToScene();

        const holder = new TransformNode("washer-fit", scene);
        for (const node of [...container.transformNodes, ...container.meshes]) {
          if (!node.parent) node.parent = holder;
        }

        const grouped = new Map<string, PBRMaterial[]>();
        const originals = new Map<string, OriginalLook>();
        for (const mesh of container.meshes) {
          mesh.alwaysSelectAsActiveMesh = true;
          mesh.receiveShadows = true;
          if (mesh.getTotalVertices() > 0) shadows.addShadowCaster(mesh, true);
          mesh.refreshBoundingInfo(true, true);
          const material = mesh.material;
          if (!(material instanceof PBRMaterial)) continue;
          const name = material.name || `material-${grouped.size + 1}`;
          const bucket = grouped.get(name) ?? [];
          if (!bucket.includes(material)) bucket.push(material);
          grouped.set(name, bucket);
          if (!originals.has(name)) {
            originals.set(name, {
              emissive: material.emissiveColor.clone(),
              transparencyMode: material.transparencyMode,
            });
          }
        }
        holder.computeWorldMatrix(true);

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

        const bounds = washerBounds(container.meshes) ?? holder.getHierarchyBoundingVectors(true);
        const size = bounds.max.subtract(bounds.min);
        const span = Math.max(size.x, size.y, size.z, 1e-4);
        const scale = WASHING_MACHINE_FIT_SPAN / span;
        const center = bounds.min.add(bounds.max).scale(0.5);
        holder.scaling.setAll(scale);
        holder.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
        holder.computeWorldMatrix(true);

        const fitted = washerBounds(container.meshes) ?? holder.getHierarchyBoundingVectors(true);
        const fittedCenter = fitted.min.add(fitted.max).scale(0.5);
        camera.minZ = Math.max(BABYLON_WASHER_ORBIT.radius / 120, 0.02);
        camera.maxZ = Math.max(BABYLON_WASHER_ORBIT.radius * 40, 40);
        camera.lowerRadiusLimit = 0.15;
        camera.upperRadiusLimit = 20;
        camera.setTarget(fittedCenter);
        const readOrbit = (): CameraOrbit => ({
          alpha: wrapAlpha(camera.alpha),
          beta: camera.beta,
          radius: camera.radius,
          targetX: camera.target.x,
          targetY: camera.target.y,
          targetZ: camera.target.z,
        });
        orbitApi.current = {
          read: readOrbit,
          write: (next) => {
            if (next.alpha != null) camera.alpha = next.alpha;
            if (next.beta != null) camera.beta = next.beta;
            if (next.radius != null) camera.radius = next.radius;
            if (next.targetX != null || next.targetY != null || next.targetZ != null) {
              const target = camera.target.clone();
              if (next.targetX != null) target.x = next.targetX;
              if (next.targetY != null) target.y = next.targetY;
              if (next.targetZ != null) target.z = next.targetZ;
              camera.setTarget(target);
            }
          },
        };
        orbitApi.current.write(BABYLON_WASHER_ORBIT);
        setCameraOrbit(BABYLON_WASHER_ORBIT);

        const groups = container.animationGroups;
        if (groups.length) {
          groups.forEach((group) => group.stop());
          groups[0].start(true);
        }

        setProgress(1);
        setStatus("Ready");

        const lastApplied = new Map<string, string>();
        scene.onBeforeRenderObservable.add(() => {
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
          if (groups.length) {
            const playing = groups[0].isPlaying;
            if (current.playAnimation && !playing) groups[0].play(true);
            if (!current.playAnimation && playing) groups[0].pause();
          }
          camera.useAutoRotationBehavior = current.autoRotate;
          scene!.environmentIntensity = current.envIntensity;
          const nextOrbit = orbitApi.current?.read();
          if (nextOrbit && orbitMoved(cameraOrbitRef.current, nextOrbit)) {
            cameraOrbitRef.current = nextOrbit;
            setCameraOrbit(nextOrbit);
          }
        });

        engine.runRenderLoop(() => scene?.render());
        window.addEventListener("resize", onResize);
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
      canvas.removeEventListener("contextmenu", onContextMenu);
      window.removeEventListener("resize", onResize);
      scene?.dispose();
      engine?.dispose();
    };
  }, []);

  const loading = !error && status !== "Ready";

  return (
    <div className="flex h-full min-h-0 w-full">
      <div className="relative min-h-0 min-w-0 flex-1 bg-[#0a0a0f]">
        <canvas ref={canvasRef} className="block h-full w-full outline-none" />
        {loading ? <LoadOverlay label="Loading washing machine…" progress={progress} /> : null}
        <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
          <span className="inline-block h-2 w-2 rounded-full bg-amber-400" />
          Babylon.js · {error ? "error" : backend}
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
