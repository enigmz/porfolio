"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three/webgpu";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

const SIDE = 24;
const SPACING = 0.55;

/**
 * A grid of GPU-instanced cubes animated by a travelling sine wave, rendered
 * through the WebGPURenderer (WebGL2 fallback). Showcases instancing.
 */
export default function WaveField() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [backend, setBackend] = useState<string>("initializing…");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGPURenderer | null = null;
    let controls: OrbitControls | null = null;
    let disposed = false;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0a0f);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
    camera.position.set(0, 11, 18);

    const geometry = new THREE.BoxGeometry(0.35, 0.35, 0.35);
    const material = new THREE.MeshStandardMaterial({
      metalness: 0.6,
      roughness: 0.35,
    });

    const total = SIDE * SIDE;
    const mesh = new THREE.InstancedMesh(geometry, material, total);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const half = (SIDE - 1) / 2;
    const cells: { x: number; z: number; d: number }[] = [];

    let index = 0;
    for (let xi = 0; xi < SIDE; xi++) {
      for (let zi = 0; zi < SIDE; zi++) {
        const x = (xi - half) * SPACING;
        const z = (zi - half) * SPACING;
        const d = Math.hypot(x, z);
        cells.push({ x, z, d });
        color.setHSL(0.58 + d * 0.015, 0.65, 0.55);
        mesh.setColorAt(index, color);
        index++;
      }
    }
    scene.add(mesh);

    scene.add(new THREE.AmbientLight(0x404060, 1.4));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.5);
    keyLight.position.set(6, 10, 4);
    scene.add(keyLight);
    const rimLight = new THREE.PointLight(0x22d3ee, 40, 50);
    rimLight.position.set(-6, 5, -6);
    scene.add(rimLight);

    const timer = new THREE.Timer();

    const onResize = () => {
      if (!renderer) return;
      const { clientWidth, clientHeight } = mount;
      renderer.setSize(clientWidth, clientHeight, false);
      camera.aspect = clientWidth / clientHeight;
      camera.updateProjectionMatrix();
    };

    const resizeObserver = new ResizeObserver(onResize);

    const init = async () => {
      try {
        renderer = new THREE.WebGPURenderer({ antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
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
        controls.autoRotate = true;
        controls.autoRotateSpeed = 0.5;

        onResize();
        resizeObserver.observe(mount);

        renderer.setAnimationLoop(() => {
          timer.update();
          const t = timer.getElapsed();
          for (let j = 0; j < total; j++) {
            const cell = cells[j];
            const y = Math.sin(cell.d * 1.1 - t * 2.2) * 0.8;
            dummy.position.set(cell.x, y, cell.z);
            dummy.updateMatrix();
            mesh.setMatrixAt(j, dummy.matrix);
          }
          mesh.instanceMatrix.needsUpdate = true;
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
      geometry.dispose();
      material.dispose();
      mesh.dispose();
    };
  }, []);

  return (
    <div className="relative h-full w-full">
      <div ref={mountRef} className="h-full w-full" />
      <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
        <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
        Three.js · {error ? "error" : backend}
      </div>
    </div>
  );
}
