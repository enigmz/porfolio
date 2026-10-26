"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three/webgpu";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import LoadOverlay from "@/demos/gltf/LoadOverlay";
import MaterialListPanel from "@/demos/washing-machine/MaterialListPanel";
import {
  INITIAL_WASHING_MACHINE_SETTINGS,
  THREE_WASHER_ORBIT,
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

type StandardLike = THREE.MeshStandardMaterial;

function isStandardLike(material: THREE.Material): material is StandardLike {
  return (material as StandardLike).isMeshStandardMaterial;
}

function washerBox(root: THREE.Object3D) {
  const box = new THREE.Box3();
  let empty = true;
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    if (list.some((item) => isGroundMaterial(item.name))) return;
    const next = new THREE.Box3().setFromObject(mesh, true);
    if (next.isEmpty()) return;
    if (empty) {
      box.copy(next);
      empty = false;
    } else {
      box.union(next);
    }
  });
  return empty ? new THREE.Box3().setFromObject(root, true) : box;
}

function snapshotMaterial(material: StandardLike): MaterialEdit {
  return {
    color: rgbToHex(material.color.r, material.color.g, material.color.b),
    metalness: material.metalness,
    roughness: material.roughness,
    opacity: material.opacity,
    emissive: material.emissiveIntensity,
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
  material.opacity = edit.opacity;
  material.transparent = original.transparent || edit.opacity < 0.999;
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

export default function WashingMachine() {
  const mountRef = useRef<HTMLDivElement>(null);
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
  const [cameraOrbit, setCameraOrbit] = useState<CameraOrbit>(THREE_WASHER_ORBIT);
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
    const mount = mountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGPURenderer | null = null;
    let controls: OrbitControls | null = null;
    let disposed = false;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0a0f);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
    camera.position.set(2.4, 1.4, 3.2);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(4, 8, 5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 0.2;
    keyLight.shadow.camera.far = 24;
    keyLight.shadow.camera.left = -4;
    keyLight.shadow.camera.right = 4;
    keyLight.shadow.camera.top = 4;
    keyLight.shadow.camera.bottom = -4;
    keyLight.shadow.camera.updateProjectionMatrix();
    scene.add(keyLight);
    scene.add(new THREE.HemisphereLight(0xc7d2fe, 0x1a1520, 1.2));
    scene.add(new THREE.AmbientLight(0x8b93a7, 0.45));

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
        room.dispose();

        controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.autoRotate = settingsRef.current.autoRotate;
        controls.autoRotateSpeed = 0.55;

        const loader = new GLTFLoader();
        const gltf = await new Promise<Awaited<ReturnType<typeof loader.loadAsync>>>((resolve, reject) => {
          loader.load(
            WASHING_MACHINE_HREF,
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
        holder.name = "washer-fit";
        const root = gltf.scene;
        holder.add(root);
        scene.add(holder);

        const grouped = new Map<string, StandardLike[]>();
        const originals = new Map<string, OriginalLook>();
        root.traverse((node) => {
          const mesh = node as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.frustumCulled = false;
          const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const item of list) {
            if (!isStandardLike(item)) continue;
            const name = item.name || `material-${grouped.size + 1}`;
            const bucket = grouped.get(name) ?? [];
            if (!bucket.includes(item)) bucket.push(item);
            grouped.set(name, bucket);
            if (!originals.has(name)) {
              originals.set(name, {
                emissive: item.emissive.clone(),
                transparent: item.transparent,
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
        const selected = preferredMaterial(names);
        settingsRef.current = { ...settingsRef.current, selected, materials: edits };
        setSettings((current) => ({ ...current, selected, materials: edits }));

        const box = washerBox(holder);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const span = Math.max(size.x, size.y, size.z, 1e-4);
        const scale = WASHING_MACHINE_FIT_SPAN / span;
        holder.scale.setScalar(scale);
        holder.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
        holder.updateWorldMatrix(true, true);

        const fitted = washerBox(holder);
        const fittedCenter = fitted.getCenter(new THREE.Vector3());
        camera.near = Math.max(THREE_WASHER_ORBIT.radius / 120, 0.02);
        camera.far = Math.max(THREE_WASHER_ORBIT.radius * 40, 40);
        camera.updateProjectionMatrix();
        controls.target.copy(fittedCenter);
        controls.minDistance = 0.15;
        controls.maxDistance = 20;

        const spherical = new THREE.Spherical();
        const offset = new THREE.Vector3();
        const readOrbit = (): CameraOrbit => {
          offset.copy(camera.position).sub(controls!.target);
          spherical.setFromVector3(offset);
          return {
            alpha: wrapAlpha(spherical.theta),
            beta: spherical.phi,
            radius: spherical.radius,
            targetX: controls!.target.x,
            targetY: controls!.target.y,
            targetZ: controls!.target.z,
          };
        };
        orbitApi.current = {
          read: readOrbit,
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
        orbitApi.current.write(THREE_WASHER_ORBIT);
        setCameraOrbit(THREE_WASHER_ORBIT);

        const mixer = gltf.animations.length ? new THREE.AnimationMixer(root) : null;
        if (mixer) mixer.clipAction(gltf.animations[0]).play();
        const clock = new THREE.Clock();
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
          if (mixer) mixer.timeScale = current.playAnimation ? 1 : 0;
          mixer?.update(clock.getDelta());
          if (controls) controls.autoRotate = current.autoRotate;
          scene.environmentIntensity = current.envIntensity;
          controls?.update();
          const nextOrbit = orbitApi.current?.read();
          if (nextOrbit && orbitMoved(cameraOrbitRef.current, nextOrbit)) {
            cameraOrbitRef.current = nextOrbit;
            setCameraOrbit(nextOrbit);
          }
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
        {loading ? <LoadOverlay label="Loading washing machine…" progress={progress} /> : null}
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
        camera={cameraOrbit}
        onCameraChange={onCameraChange}
      />
    </div>
  );
}
