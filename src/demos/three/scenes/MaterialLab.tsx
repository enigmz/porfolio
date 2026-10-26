"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three/webgpu";
import { float, mix, positionWorld, sin, time, uniform } from "three/tsl";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import MaterialPanel from "@/demos/material-lab/MaterialPanel";
import { washFromHex } from "@/demos/material-lab/colorWash";
import {
  INITIAL_MATERIAL_SETTINGS,
  colorFromHex,
  type MaterialSettings,
} from "@/demos/material-lab/config";
import { prefersReducedMotion } from "@/lib/motion";

export default function MaterialLab() {
  const mountRef = useRef<HTMLDivElement>(null);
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
    const mount = mountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGPURenderer | null = null;
    let controls: OrbitControls | null = null;
    let disposed = false;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0a0f);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 80);
    camera.position.set(3.2, 1.8, 4.2);

    const wash = washFromHex(settingsRef.current.color);
    const uFrom = uniform(new THREE.Color(settingsRef.current.color));
    const uTo = uniform(new THREE.Color(settingsRef.current.color));
    const uProgress = uniform(1);
    const n = sin(positionWorld.x.mul(3.2).add(time.mul(1.35)))
      .mul(0.37)
      .add(sin(positionWorld.y.mul(5.1).sub(time.mul(0.95)).add(positionWorld.z.mul(2.4))).mul(0.33))
      .add(sin(positionWorld.x.add(positionWorld.z).mul(1.7).add(time.mul(0.55))).mul(0.3));
    const ripple = n.mul(0.5).add(0.5).add(positionWorld.y.mul(0.12)).clamp(0, 1);
    const tide = uProgress.smoothstep(0, 0.92);
    const settle = uProgress.smoothstep(0.5, 1);
    const washAmount = mix(ripple.mul(tide), float(1), settle);
    const material = new THREE.MeshStandardNodeMaterial({
      metalness: settingsRef.current.metalness,
      roughness: settingsRef.current.roughness,
    });
    material.colorNode = mix(uFrom, uTo, washAmount);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.85, 64, 48), material);
    ball.position.y = 0.15;
    scene.add(ball);
    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), material);
    cube.position.set(-1.45, -0.12, 0.2);
    scene.add(cube);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.12, 24, 64), material);
    ring.position.set(1.45, 0.05, -0.15);
    ring.rotation.x = Math.PI / 2.4;
    scene.add(ring);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(4, 64),
      new THREE.MeshStandardMaterial({ color: 0x111118, metalness: 0.08, roughness: 0.92 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.4;
    scene.add(floor);

    scene.add(new THREE.HemisphereLight(0xc7d2fe, 0x1a1520, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 2);
    key.position.set(4, 7, 5);
    scene.add(key);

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

        const pmrem = new THREE.PMREMGenerator(renderer as never);
        const room = new RoomEnvironment();
        scene.environment = pmrem.fromScene(room, 0.04).texture;
        room.dispose();

        controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.target.set(0, 0.2, 0);
        onResize();
        resizeObserver.observe(mount);

        let lastTime = performance.now();
        renderer.setAnimationLoop(() => {
          const now = performance.now();
          const dt = Math.min(0.05, (now - lastTime) / 1000);
          lastTime = now;
          const current = settingsRef.current;
          wash.setTarget(colorFromHex(current.color));
          wash.update(dt);
          uFrom.value.setRGB(wash.from.r, wash.from.g, wash.from.b);
          uTo.value.setRGB(wash.to.r, wash.to.g, wash.to.b);
          uProgress.value = wash.progress;
          material.metalness = current.metalness;
          material.roughness = current.roughness;
          scene.environmentIntensity = current.envIntensity;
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
      <MaterialPanel settings={settings} onChange={patch} />
    </div>
  );
}
