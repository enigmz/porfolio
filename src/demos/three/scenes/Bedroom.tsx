"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three/webgpu";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  BEDROOM_COLOR_PRESETS,
  BEDROOM_FIT_SPAN,
  BEDROOM_HREF,
  INITIAL_BEDROOM_ORBIT,
  INITIAL_BEDROOM_SETTINGS,
  colorFromHex,
  preferredBedroomMaterial,
  type BedroomSettings,
  type CameraOrbit,
  type MaterialEdit,
} from "@/demos/bedroom/config";
import LoadOverlay from "@/demos/gltf/LoadOverlay";
import MaterialListPanel from "@/demos/washing-machine/MaterialListPanel";
import { rgbToHex } from "@/demos/washing-machine/config";

type StandardLike = THREE.MeshStandardMaterial;

function isStandardLike(material: THREE.Material): material is StandardLike {
  return (material as StandardLike).isMeshStandardMaterial;
}

function flattenMaterial(material: StandardLike) {
  material.metalness = 0;
  material.roughness = 1;
  material.metalnessMap = null;
  material.roughnessMap = null;
  material.emissive.set(0, 0, 0);
  material.emissiveIntensity = 0;
  material.emissiveMap = null;
  material.opacity = 1;
  material.transparent = false;
  material.alphaHash = false;
  material.alphaToCoverage = false;
  material.alphaMap = null;
  material.alphaTest = 0;
  material.depthWrite = true;
  material.depthTest = true;
  material.side = THREE.DoubleSide;
  const physical = material as THREE.MeshPhysicalMaterial;
  if (physical.isMeshPhysicalMaterial) {
    physical.clearcoat = 0;
    physical.sheen = 0;
    physical.iridescence = 0;
    physical.transmission = 0;
    physical.specularIntensity = 0;
    physical.thickness = 0;
    physical.attenuationDistance = Infinity;
  }
  material.needsUpdate = true;
}

function snapshotMaterial(material: StandardLike): MaterialEdit {
  return {
    color: rgbToHex(material.color.r, material.color.g, material.color.b),
    metalness: material.metalness,
    roughness: material.roughness,
    opacity: 1,
    emissive: 0,
  };
}

type OriginalLook = {
  emissive: THREE.Color;
  transparent: boolean;
};

function applyEdit(material: StandardLike, original: OriginalLook, edit: MaterialEdit) {
  const rgb = colorFromHex(edit.color);
  material.color.setRGB(rgb.r, rgb.g, rgb.b);
  material.metalness = edit.metalness;
  material.roughness = edit.roughness;
  material.opacity = 1;
  material.transparent = false;
  material.alphaMap = null;
  material.alphaTest = 0;
  material.depthWrite = true;
  if (edit.emissive <= 0) {
    material.emissive.set(0, 0, 0);
    material.emissiveIntensity = 0;
  } else {
    material.emissive.copy(
      original.emissive.r + original.emissive.g + original.emissive.b > 0
        ? original.emissive
        : new THREE.Color(1, 1, 1),
    );
    material.emissiveIntensity = edit.emissive;
  }
}

function meshSize(mesh: THREE.Mesh) {
  return new THREE.Box3().setFromObject(mesh).getSize(new THREE.Vector3());
}

function isRoomShell(mesh: THREE.Mesh, roomSpan: number) {
  if (/^(cube|plane)(\.\d+)?$/i.test(mesh.name)) return true;
  const size = meshSize(mesh);
  return Math.max(size.x, size.y, size.z) > roomSpan * 0.5;
}

function applyCoplanarBias(root: THREE.Object3D, roomSpan: number) {
  const shellMaterials = new Set<THREE.Material>();
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const shell = isRoomShell(mesh, roomSpan);
    mesh.renderOrder = shell ? -1 : 1;
    if (shell) {
      for (const item of list) shellMaterials.add(item);
    }
  });

  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const item of list) {
      if (shellMaterials.has(item)) {
        item.side = THREE.DoubleSide;
        item.polygonOffset = true;
        item.polygonOffsetFactor = 8;
        item.polygonOffsetUnits = 8;
      } else {
        item.side = THREE.FrontSide;
        item.polygonOffset = false;
      }
      item.needsUpdate = true;
    }
  });
}

function uniqueMaterialName(name: string, used: Set<string>) {
  const base = name.trim() || "Material";
  if (!used.has(base)) {
    used.add(base);
    return base;
  }
  let index = 2;
  while (used.has(`${base} ${index}`)) index += 1;
  const next = `${base} ${index}`;
  used.add(next);
  return next;
}

export default function Bedroom() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [backend, setBackend] = useState("initializing…");
  const [status, setStatus] = useState("Loading model…");
  const [progress, setProgress] = useState<number | null>(0);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<BedroomSettings>(INITIAL_BEDROOM_SETTINGS);
  const settingsRef = useRef(settings);
  const originalsRef = useRef<Record<string, MaterialEdit>>({});
  const orbitApi = useRef<{
    write: (patch: Partial<CameraOrbit>) => void;
  } | null>(null);

  const patch = (next: Partial<BedroomSettings>) =>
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
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGPURenderer | null = null;
    let controls: OrbitControls | null = null;
    let disposed = false;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0a0f);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.0002, 24);
    camera.position.set(3.2, 1.8, 4.4);

    const keyLight = new THREE.DirectionalLight(0xfff1e0, 1.15);
    keyLight.position.set(5, 8, 4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.bias = -0.0002;
    scene.add(keyLight);
    scene.add(new THREE.HemisphereLight(0xffe8c8, 0x1a1520, 0.4));
    scene.add(new THREE.AmbientLight(0xb8a994, 0.15));

    const onResize = () => {
      if (!renderer) return;
      const { clientWidth, clientHeight } = mount;
      renderer.setSize(clientWidth, clientHeight, false);
      camera.aspect = clientWidth / Math.max(1, clientHeight);
      camera.updateProjectionMatrix();
    };
    const resizeObserver = new ResizeObserver(onResize);

    const init = async () => {
      try {
        renderer = new THREE.WebGPURenderer({ antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.shadowMap.enabled = true;
        await renderer.init();
        if (disposed) {
          renderer.dispose();
          return;
        }

        const isWebGPU = Boolean(
          (renderer.backend as { isWebGPUBackend?: boolean })?.isWebGPUBackend,
        );
        setBackend(isWebGPU ? "WebGPU" : "WebGL2");

        renderer.domElement.style.display = "block";
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        mount.appendChild(renderer.domElement);

        const pmrem = new THREE.PMREMGenerator(renderer as never);
        const room = new RoomEnvironment();
        scene.environment = pmrem.fromScene(room, 0.04).texture;
        scene.environmentIntensity = INITIAL_BEDROOM_SETTINGS.envIntensity;
        room.dispose();

        controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.autoRotate = settingsRef.current.autoRotate;
        controls.autoRotateSpeed = 0.35;

        const loader = new GLTFLoader();
        const gltf = await new Promise<Awaited<ReturnType<typeof loader.loadAsync>>>((resolve, reject) => {
          loader.load(
            BEDROOM_HREF,
            resolve,
            (event) => {
              if (!event.total) return;
              setProgress(event.loaded / event.total);
              setStatus(`Loading ${(event.loaded / 1e6).toFixed(1)} / ${(event.total / 1e6).toFixed(1)} MB`);
            },
            reject,
          );
        });
        if (disposed) return;

        const holder = new THREE.Group();
        holder.name = "bedroom-fit";
        const root = gltf.scene;
        holder.add(root);
        scene.add(holder);

        const grouped = new Map<string, StandardLike[]>();
        const originals = new Map<string, OriginalLook>();
        const usedNames = new Set<string>();
        const materialKeys = new Map<StandardLike, string>();
        root.traverse((node) => {
          const mesh = node as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.frustumCulled = false;
          const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const item of list) {
            item.side = THREE.DoubleSide;
            item.transparent = false;
            item.opacity = 1;
            item.alphaTest = 0;
            item.alphaHash = false;
            item.depthWrite = true;
            item.depthTest = true;
            if ("alphaMap" in item) (item as StandardLike).alphaMap = null;
            item.needsUpdate = true;
            if (!isStandardLike(item)) continue;
            let name = materialKeys.get(item);
            if (!name) {
              name = uniqueMaterialName(item.name || `material-${grouped.size + 1}`, usedNames);
              materialKeys.set(item, name);
              flattenMaterial(item);
              grouped.set(name, [item]);
              originals.set(name, {
                emissive: new THREE.Color(0, 0, 0),
                transparent: false,
              });
            }
          }
        });
        holder.updateWorldMatrix(true, true);

        const names = [...grouped.keys()];
        const edits: Record<string, MaterialEdit> = {};
        for (const name of names) {
          const sample = grouped.get(name)?.[0];
          if (!sample) continue;
          edits[name] = snapshotMaterial(sample);
        }
        originalsRef.current = edits;
        const selected = preferredBedroomMaterial(names);
        settingsRef.current = { ...settingsRef.current, selected, materials: edits };
        setSettings((current) => ({ ...current, selected, materials: edits }));

        const box = new THREE.Box3().setFromObject(holder, true);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const span = Math.max(size.x, size.y, size.z, 1e-4);
        const scale = BEDROOM_FIT_SPAN / span;
        holder.scale.setScalar(scale);
        holder.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
        holder.updateWorldMatrix(true, true);

        const fitted = new THREE.Box3().setFromObject(holder, true);
        const fittedCenter = fitted.getCenter(new THREE.Vector3());
        const fittedSize = fitted.getSize(new THREE.Vector3());
        applyCoplanarBias(holder, Math.max(fittedSize.x, fittedSize.y, fittedSize.z));
        const extent = Math.max(fittedSize.x, fittedSize.y, fittedSize.z, 2);
        keyLight.position.set(extent * 0.55, extent * 1.15, extent * 0.7);
        keyLight.shadow.camera.near = 0.2;
        keyLight.shadow.camera.far = extent * 6;
        keyLight.shadow.camera.left = -extent;
        keyLight.shadow.camera.right = extent;
        keyLight.shadow.camera.top = extent;
        keyLight.shadow.camera.bottom = -extent;
        keyLight.shadow.camera.updateProjectionMatrix();

        const fitCameraPlanes = () => {
          const distance = camera.position.distanceTo(controls!.target);
          camera.near = THREE.MathUtils.clamp(distance * 0.02, 0.003, 0.04);
          camera.far = Math.max(distance + fittedSize.length() * 1.6, 12);
          camera.updateProjectionMatrix();
        };
        fitCameraPlanes();
        controls.target.copy(fittedCenter);
        controls.minDistance = 0.02;
        controls.maxDistance = 20;

        const spherical = new THREE.Spherical();
        const offset = new THREE.Vector3();
        orbitApi.current = {
          write: (next) => {
            offset.copy(camera.position).sub(controls!.target);
            spherical.setFromVector3(offset);
            if (next.alpha != null) spherical.theta = next.alpha;
            if (next.beta != null) spherical.phi = next.beta;
            if (next.radius != null) spherical.radius = next.radius;
            if (next.targetX != null) controls!.target.x = next.targetX;
            if (next.targetY != null) controls!.target.y = next.targetY;
            if (next.targetZ != null) controls!.target.z = next.targetZ;
            spherical.makeSafe();
            offset.setFromSpherical(spherical);
            camera.position.copy(controls!.target).add(offset);
            controls!.update();
          },
        };
        orbitApi.current.write(INITIAL_BEDROOM_ORBIT);
        fitCameraPlanes();

        setProgress(1);
        setStatus("Ready");

        onResize();
        resizeObserver.observe(mount);

        const lastApplied = new Map<string, string>();
        renderer.setAnimationLoop(() => {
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
          if (controls) controls.autoRotate = current.autoRotate;
          scene.environmentIntensity = current.envIntensity;
          controls?.update();
          fitCameraPlanes();
          renderer?.render(scene, camera);
        });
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
      resizeObserver.disconnect();
      controls?.dispose();
      if (renderer) {
        renderer.setAnimationLoop(null);
        renderer.domElement.remove();
        renderer.dispose();
      }
      scene.traverse((node) => {
        const mesh = node as THREE.Mesh;
        mesh.geometry?.dispose();
        const material = mesh.material;
        if (Array.isArray(material)) material.forEach((item) => item.dispose());
        else material?.dispose();
      });
    };
  }, []);

  const loading = !error && status !== "Ready";

  return (
    <div className="flex h-full min-h-0 w-full">
      <div className="relative min-h-0 min-w-0 flex-1 bg-[#0a0a0f]">
        <div ref={mountRef} className="h-full w-full" />
        {loading ? <LoadOverlay label="Loading bedroom…" progress={progress} /> : null}
        <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
          Three.js · {error ? "error" : backend}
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
        subtitle="bedroom_2.glb · live PBR edits"
        colorPresets={BEDROOM_COLOR_PRESETS}
        hasAnimation={false}
        hasEmissive={false}
        hasCamera={false}
        hasOpacity={false}
      />
    </div>
  );
}
