"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three/webgpu";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import GltfPanel from "@/demos/gltf/GltfPanel";
import LoadOverlay from "@/demos/gltf/LoadOverlay";
import type { GltfSettings } from "@/demos/gltf/config";
import type { ModelViewerSpec } from "@/demos/gltf/spec";
import { prefersReducedMotion } from "@/lib/motion";

export default function ModelScene({ spec }: { spec: ModelViewerSpec }) {
  const mountRef = useRef<HTMLDivElement>(null);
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
    const mount = mountRef.current;
    const href = spec.href;
    if (!mount || !href) return;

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
    if (spec.softShadows) {
      keyLight.shadow.radius = 5;
      keyLight.shadow.bias = -0.0002;
      keyLight.shadow.normalBias = 0.04;
      keyLight.shadow.intensity = 0.62;
      keyLight.shadow.camera.near = 0.8;
      keyLight.shadow.camera.far = 18;
      keyLight.shadow.camera.left = -3.2;
      keyLight.shadow.camera.right = 3.2;
      keyLight.shadow.camera.top = 3.2;
      keyLight.shadow.camera.bottom = -3.2;
    }
    keyLight.shadow.camera.updateProjectionMatrix();
    scene.add(keyLight);
    scene.add(keyLight.target);
    scene.add(new THREE.HemisphereLight(0xc7d2fe, 0x1a1520, 1.35));
    scene.add(new THREE.AmbientLight(0x8b93a7, 0.55));

    let floor: THREE.Mesh | null = null;
    if (!spec.hideFloor) {
      floor = new THREE.Mesh(
        new THREE.CircleGeometry(4, 64),
        new THREE.MeshStandardMaterial({ color: 0x111118, metalness: 0.08, roughness: 0.92 }),
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);
    }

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
        if (spec.softShadows) renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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
        controls.autoRotateSpeed = spec.siteFraming ? 0.28 : 0.55;

        const loader = new GLTFLoader();
        const gltf = await new Promise<Awaited<ReturnType<typeof loader.loadAsync>>>((resolve, reject) => {
          loader.load(
            href,
            resolve,
            (event) => {
              if (!spec.showProgress || !event.total) return;
              setProgress(event.loaded / event.total);
              setStatus(`Loading ${(event.loaded / 1e6).toFixed(1)} / ${(event.total / 1e6).toFixed(1)} MB`);
            },
            reject,
          );
        });
        if (disposed) return;

        const holder = new THREE.Group();
        holder.name = "gltf-fit";
        const root = gltf.scene;
        holder.add(root);
        scene.add(holder);

        root.traverse((node) => {
          const mesh = node as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.frustumCulled = false;
          const skinned = node as THREE.SkinnedMesh;
          if (skinned.isSkinnedMesh) {
            skinned.skeleton.pose();
            skinned.skeleton.update();
            skinned.computeBoundingBox();
            skinned.computeBoundingSphere();
          }
        });
        holder.updateWorldMatrix(true, true);

        const box = new THREE.Box3().setFromObject(holder, true);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const span = Math.max(size.x, size.y, size.z, 1e-4);
        const scale = spec.fitSpan / span;
        holder.scale.setScalar(scale);
        holder.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
        holder.updateWorldMatrix(true, true);

        const fitted = new THREE.Box3().setFromObject(holder, true);
        const fittedSize = fitted.getSize(new THREE.Vector3());
        const fittedCenter = fitted.getCenter(new THREE.Vector3());
        const radius = Math.max(fittedSize.x, fittedSize.y, fittedSize.z, 0.5) * 0.9;
        if (floor) floor.position.y = fitted.min.y - 0.001;
        camera.near = Math.max(radius / 120, 0.02);
        camera.far = Math.max(radius * 40, 40);
        if (spec.siteFraming) {
          camera.position.set(
            fittedCenter.x + radius * 0.85,
            fittedCenter.y + radius * 0.7,
            fittedCenter.z + radius * 0.9,
          );
          controls.maxPolarAngle = Math.PI / 2.08;
          controls.minDistance = radius * 0.2;
          controls.maxDistance = radius * 5;
        } else {
          camera.position.set(
            fittedCenter.x + radius * 1.2,
            fittedCenter.y + radius * 0.45,
            fittedCenter.z + radius * 1.45,
          );
          controls.minDistance = radius * 0.2;
          controls.maxDistance = radius * 8;
        }
        camera.updateProjectionMatrix();
        controls.target.copy(fittedCenter);
        controls.update();

        const mixer = gltf.animations.length ? new THREE.AnimationMixer(root) : null;
        const actions = new Map<string, THREE.AnimationAction>();
        let activeClip = "";
        if (mixer && spec.enableClips) {
          const names = gltf.animations.map((item) => item.name || "clip");
          const idle = names.find((name) => /idle/i.test(name)) ?? names[0];
          for (const animation of gltf.animations) {
            const name = animation.name || "clip";
            actions.set(name, mixer.clipAction(animation));
          }
          if (idle) {
            actions.get(idle)?.play();
            activeClip = idle;
            setClips(names);
            setClip(idle);
            clipRef.current = idle;
          }
        } else if (mixer) {
          const idle =
            gltf.animations.find((item) => /idle/i.test(item.name)) ?? gltf.animations[0];
          mixer.clipAction(idle).play();
        }
        const clock = new THREE.Clock();
        setProgress(1);
        setStatus("Ready");

        onResize();
        resizeObserver.observe(mount);

        renderer.setAnimationLoop(() => {
          const current = settingsRef.current;
          const nextClip = clipRef.current;
          if (mixer && nextClip && nextClip !== activeClip && actions.has(nextClip)) {
            actions.get(activeClip)?.fadeOut(0.2);
            actions.get(nextClip)?.reset().fadeIn(0.2).play();
            activeClip = nextClip;
          }
          mixer?.update(clock.getDelta());
          if (controls) controls.autoRotate = current.autoRotate;
          if (renderer) {
            renderer.toneMappingExposure = current.exposure;
            renderer.shadowMap.enabled = current.shadows;
          }
          keyLight.intensity = current.lightIntensity;
          scene.environmentIntensity = current.envIntensity;
          controls?.update();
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
  }, [spec]);

  const loading = Boolean(spec.href) && !error && status !== "Ready";

  return (
    <div className="flex h-full min-h-0 w-full">
      <div className="relative min-h-0 min-w-0 flex-1 bg-[#0a0a0f]">
        <div ref={mountRef} className="h-full w-full" />
        {!spec.href ? (
          <div className="absolute inset-0 flex items-center justify-center px-6">
            <p className="max-w-sm text-center text-sm text-white/60">{spec.waitingBody}</p>
          </div>
        ) : null}
        {spec.showProgress && loading ? (
          <LoadOverlay label={spec.loadLabel ?? "Loading model…"} progress={progress} />
        ) : null}
        <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
          Three.js · {error ? "error" : backend}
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
