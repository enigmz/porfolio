"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three/webgpu";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import PickPanel from "@/demos/pick-scene/PickPanel";
import {
  INITIAL_PICK_SETTINGS,
  PICK_PARTS,
  type PickSettings,
} from "@/demos/pick-scene/config";
import { prefersReducedMotion } from "@/lib/motion";

type PartData = { id: string; label: string; rest: THREE.Vector3 };

export default function PickScene() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [backend, setBackend] = useState("initializing…");
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState("");
  const [settings, setSettings] = useState<PickSettings>({
    ...INITIAL_PICK_SETTINGS,
    autoRotate: INITIAL_PICK_SETTINGS.autoRotate && !prefersReducedMotion(),
  });
  const settingsRef = useRef(settings);
  const selectedRef = useRef(selected);
  const patch = (next: Partial<PickSettings>) => setSettings((current) => ({ ...current, ...next }));

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGPURenderer | null = null;
    let controls: OrbitControls | null = null;
    let disposed = false;
    const detachers: Array<() => void> = [];
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0a0f);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 80);
    camera.position.set(3.4, 2.1, 4.4);

    const group = new THREE.Group();
    scene.add(group);
    const pickables: THREE.Mesh[] = [];

    for (const part of PICK_PARTS) {
      const geometry =
        part.kind === "sphere"
          ? new THREE.SphereGeometry(0.5, 32, 24)
          : part.kind === "box"
            ? new THREE.BoxGeometry(1, 1, 1)
            : part.kind === "cylinder"
              ? new THREE.CylinderGeometry(1, 1, 1, 24)
              : new THREE.TorusGeometry(0.72, 0.09, 16, 48);
      const mesh = new THREE.Mesh(
        geometry,
        new THREE.MeshStandardMaterial({
          color: part.color,
          metalness: 0.45,
          roughness: 0.35,
        }),
      );
      mesh.position.set(...part.position);
      if (part.rotation) mesh.rotation.set(...part.rotation);
      mesh.scale.set(...part.scale);
      const data: PartData = { id: part.id, label: part.label, rest: mesh.position.clone() };
      mesh.userData = data;
      group.add(mesh);
      pickables.push(mesh);
    }

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(4.5, 64),
      new THREE.MeshStandardMaterial({ color: 0x111118, metalness: 0.08, roughness: 0.92 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.35;
    scene.add(floor);

    scene.add(new THREE.HemisphereLight(0xc7d2fe, 0x1a1520, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 2.1);
    key.position.set(4, 8, 5);
    scene.add(key);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDown: { x: number; y: number } | null = null;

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

        controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.target.set(0, 0.35, 0);

        const canvas = renderer.domElement;
        const onDown = (event: PointerEvent) => {
          pointerDown = { x: event.clientX, y: event.clientY };
        };
        const onUp = (event: PointerEvent) => {
          if (!pointerDown) return;
          const dx = event.clientX - pointerDown.x;
          const dy = event.clientY - pointerDown.y;
          pointerDown = null;
          if (dx * dx + dy * dy > 16) return;
          const rect = canvas.getBoundingClientRect();
          pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
          pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointer, camera);
          const hit = raycaster.intersectObjects(pickables, false)[0];
          if (!hit) return;
          const mesh = hit.object as THREE.Mesh;
          const data = mesh.userData as PartData;
          setSelected(data.label);
          selectedRef.current = data.id;
        };
        canvas.addEventListener("pointerdown", onDown);
        canvas.addEventListener("pointerup", onUp);
        detachers.push(() => {
          canvas.removeEventListener("pointerdown", onDown);
          canvas.removeEventListener("pointerup", onUp);
        });

        onResize();
        resizeObserver.observe(mount);

        renderer.setAnimationLoop(() => {
          const current = settingsRef.current;
          const explode = current.explode * 1.35;
          for (const mesh of pickables) {
            const data = mesh.userData as PartData;
            const dir = data.rest.clone();
            if (dir.lengthSq() < 1e-6) dir.set(0, 1, 0);
            dir.normalize();
            mesh.position.copy(data.rest).addScaledVector(dir, explode);
            const material = mesh.material as THREE.MeshStandardMaterial;
            material.emissive.setHex(selectedRef.current === data.id ? 0x334155 : 0x000000);
          }
          if (controls) controls.autoRotate = current.autoRotate;
          controls?.update();
          renderer?.render(scene, camera);
        });
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "Failed to init renderer");
      }
    };

    init();

    return () => {
      disposed = true;
      detachers.forEach((detach) => detach());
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
        const item = mesh.material;
        if (Array.isArray(item)) item.forEach((entry) => entry.dispose());
        else item?.dispose();
      });
    };
  }, []);

  return (
    <div className="flex h-full min-h-0 w-full">
      <div className="relative min-h-0 min-w-0 flex-1 bg-[#0a0a0f]">
        <div ref={mountRef} className="h-full w-full" />
        <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
          Three.js · {error ? "error" : backend}
        </div>
      </div>
      <PickPanel settings={settings} onChange={patch} selected={selected} />
    </div>
  );
}
