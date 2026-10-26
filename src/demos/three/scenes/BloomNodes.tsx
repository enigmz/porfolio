"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three/webgpu";
import { pass } from "three/tsl";
import { bloom } from "three/examples/jsm/tsl/display/BloomNode.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import LiveAside, { Slider, Toggle } from "@/components/LiveAside";
import { prefersReducedMotion } from "@/lib/motion";

type BloomSettings = {
  strength: number;
  radius: number;
  threshold: number;
  autoRotate: boolean;
};

const INITIAL: BloomSettings = {
  strength: 0.85,
  radius: 0.42,
  threshold: 0.55,
  autoRotate: true,
};

export default function BloomNodes() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [backend, setBackend] = useState("initializing…");
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<BloomSettings>({
    ...INITIAL,
    autoRotate: INITIAL.autoRotate && !prefersReducedMotion(),
  });
  const settingsRef = useRef(settings);
  const patch = (next: Partial<BloomSettings>) => setSettings((current) => ({ ...current, ...next }));

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGPURenderer | null = null;
    let controls: OrbitControls | null = null;
    let pipeline: THREE.RenderPipeline | null = null;
    let disposed = false;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x05050a);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 80);
    camera.position.set(4.2, 2.4, 5.2);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(5, 64),
      new THREE.MeshStandardMaterial({ color: 0x0b0b12, metalness: 0.2, roughness: 0.85 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.1;
    scene.add(floor);

    const knot = new THREE.Mesh(
      new THREE.TorusKnotGeometry(0.7, 0.22, 160, 24),
      new THREE.MeshStandardMaterial({
        color: 0x1e1b4b,
        metalness: 0.3,
        roughness: 0.35,
        emissive: new THREE.Color(0x6366f1),
        emissiveIntensity: 1.8,
      }),
    );
    scene.add(knot);

    const neon = new THREE.Mesh(
      new THREE.TorusGeometry(1.55, 0.045, 12, 80),
      new THREE.MeshStandardMaterial({
        color: 0x042f2e,
        emissive: new THREE.Color(0x22d3ee),
        emissiveIntensity: 3.2,
        metalness: 0.1,
        roughness: 0.4,
      }),
    );
    neon.rotation.x = Math.PI / 2;
    scene.add(neon);

    for (let i = 0; i < 5; i++) {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 1.6, 0.12),
        new THREE.MeshStandardMaterial({
          color: 0x111827,
          emissive: new THREE.Color(i % 2 ? 0xf59e0b : 0xf43f5e),
          emissiveIntensity: 2.4,
        }),
      );
      const angle = (i / 5) * Math.PI * 2;
      bar.position.set(Math.cos(angle) * 2.1, -0.3, Math.sin(angle) * 2.1);
      scene.add(bar);
    }

    scene.add(new THREE.HemisphereLight(0x334155, 0x020617, 0.55));
    const key = new THREE.DirectionalLight(0xffffff, 0.7);
    key.position.set(3, 6, 4);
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

        controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.target.set(0, 0.1, 0);

        const scenePass = pass(scene, camera);
        const sceneColor = scenePass.getTextureNode("output");
        const bloomPass = bloom(sceneColor, INITIAL.strength, INITIAL.radius, INITIAL.threshold);
        pipeline = new THREE.RenderPipeline(renderer);
        pipeline.outputNode = sceneColor.add(bloomPass);

        onResize();
        resizeObserver.observe(mount);

        const clock = new THREE.Clock();
        renderer.setAnimationLoop(() => {
          const current = settingsRef.current;
          bloomPass.strength.value = current.strength;
          bloomPass.radius.value = current.radius;
          bloomPass.threshold.value = current.threshold;
          knot.rotation.y += clock.getDelta() * 0.25;
          if (controls) controls.autoRotate = current.autoRotate;
          controls?.update();
          pipeline?.render();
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
      pipeline?.dispose();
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
      <div className="relative min-h-0 min-w-0 flex-1 bg-[#05050a]">
        <div ref={mountRef} className="h-full w-full" />
        <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
          Three.js · {error ? "error" : backend}
        </div>
      </div>
      <LiveAside title="Bloom" subtitle="WebGPU RenderPipeline + TSL bloom()">
        <Toggle
          label="Auto rotate"
          checked={settings.autoRotate}
          onChange={(autoRotate) => patch({ autoRotate })}
        />
        <Slider
          label="Strength"
          value={settings.strength}
          min={0}
          max={2.2}
          step={0.05}
          onChange={(strength) => patch({ strength })}
        />
        <Slider
          label="Radius"
          value={settings.radius}
          min={0}
          max={1}
          step={0.01}
          onChange={(radius) => patch({ radius })}
        />
        <Slider
          label="Threshold"
          value={settings.threshold}
          min={0}
          max={1}
          step={0.01}
          onChange={(threshold) => patch({ threshold })}
        />
        <p className="text-xs text-white/55">
          Emissive knot, ring and bars feed a TSL bloom pass instead of a raw render.
        </p>
      </LiveAside>
    </div>
  );
}
