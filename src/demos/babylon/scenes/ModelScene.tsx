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
  MeshBuilder,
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
import "@babylonjs/loaders/glTF/2.0/Extensions/KHR_materials_unlit";
import GltfPanel from "@/demos/gltf/GltfPanel";
import LoadOverlay from "@/demos/gltf/LoadOverlay";
import type { GltfSettings } from "@/demos/gltf/config";
import type { ModelViewerSpec } from "@/demos/gltf/spec";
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
        scene.createDefaultEnvironment({
          createGround: false,
          createSkybox: false,
        });

        RegisterGLTFFileLoader();
        RegisterGLTF2Loader();

        const camera = new ArcRotateCamera(
          "camera",
          Math.PI / 3,
          spec.siteFraming ? Math.PI / 3.1 : Math.PI / 2.55,
          4,
          Vector3.Zero(),
          scene,
        );
        camera.attachControl(canvas, true, false);
        camera.wheelPrecision = 50;
        camera.panningSensibility = 80;
        canvas.addEventListener("contextmenu", onContextMenu);
        camera.useAutoRotationBehavior = settingsRef.current.autoRotate;
        if (camera.autoRotationBehavior) {
          camera.autoRotationBehavior.idleRotationSpeed = spec.siteFraming ? 0.12 : 0.25;
        }

        const hemi = new HemisphericLight("hemi", new Vector3(0, 1, 0), scene);
        hemi.intensity = 1.15;
        hemi.diffuse = new Color3(0.85, 0.88, 1);
        hemi.groundColor = new Color3(0.18, 0.14, 0.12);

        const key = new DirectionalLight("key", new Vector3(-0.45, -1, -0.35), scene);
        key.position = new Vector3(4, 8, 5);
        key.intensity = settingsRef.current.lightIntensity;
        key.shadowEnabled = true;

        let floor: ReturnType<typeof MeshBuilder.CreateDisc> | null = null;
        if (!spec.hideFloor) {
          floor = MeshBuilder.CreateDisc("floor", { radius: 4, tessellation: 64 }, scene);
          floor.rotation.x = Math.PI / 2;
          floor.receiveShadows = true;
          const floorMat = new PBRMaterial("floorMat", scene);
          floorMat.albedoColor = new Color3(0.07, 0.07, 0.1);
          floorMat.metallic = 0.08;
          floorMat.roughness = 0.92;
          floor.material = floorMat;
        }

        const shadows = new ShadowGenerator(2048, key);
        shadows.useBlurExponentialShadowMap = true;
        shadows.blurKernel = 32;

        const container = await LoadAssetContainerAsync(href, scene, {
          pluginExtension: ".glb",
          onProgress: (event) => {
            if (!spec.showProgress || !event.lengthComputable || !event.total) return;
            setProgress(event.loaded / event.total);
            setStatus(`Loading ${(event.loaded / 1e6).toFixed(1)} / ${(event.total / 1e6).toFixed(1)} MB`);
          },
          pluginOptions: {
            gltf: {
              alwaysComputeBoundingBox: true,
              alwaysComputeSkeletonRootNode: true,
              animationStartMode: spec.enableClips
                ? GLTFLoaderAnimationStartMode.NONE
                : GLTFLoaderAnimationStartMode.FIRST,
            },
          },
        });
        if (disposed) return;
        container.addAllToScene();

        const holder = new TransformNode("gltf-fit", scene);
        for (const node of [...container.transformNodes, ...container.meshes]) {
          if (!node.parent) node.parent = holder;
        }

        for (const mesh of container.meshes) {
          mesh.alwaysSelectAsActiveMesh = true;
          mesh.receiveShadows = true;
          if (mesh.getTotalVertices() > 0) shadows.addShadowCaster(mesh, true);
          mesh.skeleton?.prepare();
          mesh.refreshBoundingInfo(true, true);
        }
        holder.computeWorldMatrix(true);

        const bounds = holder.getHierarchyBoundingVectors(true);
        const size = bounds.max.subtract(bounds.min);
        const span = Math.max(size.x, size.y, size.z, 1e-4);
        const scale = spec.fitSpan / span;
        const center = bounds.min.add(bounds.max).scale(0.5);
        holder.scaling.setAll(scale);
        holder.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
        holder.computeWorldMatrix(true);

        const fitted = holder.getHierarchyBoundingVectors(true);
        const fittedSize = fitted.max.subtract(fitted.min);
        const fittedCenter = fitted.min.add(fitted.max).scale(0.5);
        const radius = Math.max(fittedSize.x, fittedSize.y, fittedSize.z, 0.5) * 0.9;
        if (floor) floor.position.y = fitted.min.y - 0.001;
        camera.minZ = Math.max(radius / 120, 0.02);
        camera.maxZ = Math.max(radius * 40, 40);
        camera.setTarget(fittedCenter);
        if (spec.siteFraming) {
          camera.upperBetaLimit = Math.PI / 2.08;
          camera.lowerRadiusLimit = radius * 0.2;
          camera.upperRadiusLimit = radius * 5;
          camera.radius = radius * 1.4;
        } else {
          camera.lowerRadiusLimit = radius * 0.2;
          camera.upperRadiusLimit = radius * 8;
          camera.radius = radius * 2.1;
        }
        camera.panningSensibility = Math.max(40, 400 / Math.max(radius, 1));

        const groups = container.animationGroups;
        let activeClip = "";
        if (spec.enableClips && groups.length) {
          const names = groups.map((group) => group.name);
          const idle = names.find((name) => /idle/i.test(name)) ?? names[0];
          groups.forEach((group) => group.stop());
          const start = groups.find((group) => group.name === idle);
          start?.start(true);
          activeClip = idle;
          setClips(names);
          setClip(idle);
          clipRef.current = idle;
        }

        setProgress(1);
        setStatus("Ready");

        scene.onBeforeRenderObservable.add(() => {
          const current = settingsRef.current;
          const nextClip = clipRef.current;
          if (spec.enableClips && nextClip && nextClip !== activeClip) {
            groups.forEach((group) => group.stop());
            groups.find((group) => group.name === nextClip)?.start(true);
            activeClip = nextClip;
          }
          camera.useAutoRotationBehavior = current.autoRotate;
          scene!.environmentIntensity = current.envIntensity;
          scene!.imageProcessingConfiguration.exposure = current.exposure;
          key.intensity = current.lightIntensity;
          key.shadowEnabled = current.shadows;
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
          <span className="inline-block h-2 w-2 rounded-full bg-amber-400" />
          Babylon.js · {error ? "error" : backend}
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
