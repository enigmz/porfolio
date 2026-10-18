"use client";

import { useEffect, useRef, useState } from "react";
import * as pc from "playcanvas";

/**
 * PlayCanvas demo. `createGraphicsDevice` tries WebGPU first and automatically
 * falls back to WebGL2. Only built-in materials are used, whose shaders are
 * authored in WGSL, so no glslang/twgsl transpilers are required.
 */
export default function MetalTorus() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [backend, setBackend] = useState<string>("initializing…");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const mount = canvas.parentElement;
    if (!mount) return;

    let app: pc.Application | null = null;
    let disposed = false;
    let resizeObserver: ResizeObserver | null = null;
    const detachers: Array<() => void> = [];

    const resize = () => {
      if (!app) return;
      // Guard against a zero-sized container on the first frame: a 0×0
      // backbuffer makes the WebGPU device fail to create its render target.
      app.resizeCanvas(
        Math.max(1, mount.clientWidth),
        Math.max(1, mount.clientHeight),
      );
    };

    const init = async () => {
      try {
        const device = await pc.createGraphicsDevice(canvas, {
          deviceTypes: [pc.DEVICETYPE_WEBGPU], // webgl2 is appended as fallback
          antialias: true,
        });
        device.maxPixelRatio = Math.min(window.devicePixelRatio, 2);

        if (disposed) {
          device.destroy();
          return;
        }

        app = new pc.Application(canvas, { graphicsDevice: device });
        app.setCanvasFillMode(pc.FILLMODE_NONE);
        app.setCanvasResolution(pc.RESOLUTION_AUTO);

        setBackend(device.isWebGPU ? "WebGPU" : "WebGL2");

        app.scene.ambientLight = new pc.Color(0.25, 0.27, 0.38);

        const camera = new pc.Entity("camera");
        camera.addComponent("camera", {
          clearColor: new pc.Color(0.04, 0.04, 0.06),
          fov: 45,
        });
        app.root.addChild(camera);

        // Lightweight orbit controller (drag to rotate, wheel to zoom). Mirrors
        // the OrbitControls behaviour used in the Three.js and Babylon.js demos.
        const target = new pc.Vec3(0, 0, 0);
        const start = new pc.Vec3(4, 2.5, 5);
        let distance = start.length();
        let yaw = Math.atan2(start.x, start.z);
        let pitch = Math.asin(start.y / distance);
        let autoRotate = true;
        let dragging = false;
        let lastX = 0;
        let lastY = 0;

        const minPitch = -10 * pc.math.DEG_TO_RAD;
        const maxPitch = 80 * pc.math.DEG_TO_RAD;
        const minDistance = 4;
        const maxDistance = 14;

        const onPointerDown = (e: PointerEvent) => {
          dragging = true;
          autoRotate = false;
          lastX = e.clientX;
          lastY = e.clientY;
          canvas.style.cursor = "grabbing";
          canvas.setPointerCapture(e.pointerId);
        };
        const onPointerMove = (e: PointerEvent) => {
          if (!dragging) return;
          yaw += (e.clientX - lastX) * 0.005;
          pitch += (e.clientY - lastY) * 0.005;
          pitch = Math.max(minPitch, Math.min(maxPitch, pitch));
          lastX = e.clientX;
          lastY = e.clientY;
        };
        const onPointerUp = (e: PointerEvent) => {
          dragging = false;
          canvas.style.cursor = "grab";
          if (canvas.hasPointerCapture(e.pointerId)) {
            canvas.releasePointerCapture(e.pointerId);
          }
        };
        const onWheel = (e: WheelEvent) => {
          e.preventDefault();
          distance = Math.max(
            minDistance,
            Math.min(maxDistance, distance + e.deltaY * 0.01),
          );
        };

        canvas.style.cursor = "grab";
        canvas.addEventListener("pointerdown", onPointerDown);
        canvas.addEventListener("pointermove", onPointerMove);
        canvas.addEventListener("pointerup", onPointerUp);
        canvas.addEventListener("pointerleave", onPointerUp);
        canvas.addEventListener("wheel", onWheel, { passive: false });
        detachers.push(() => {
          canvas.removeEventListener("pointerdown", onPointerDown);
          canvas.removeEventListener("pointermove", onPointerMove);
          canvas.removeEventListener("pointerup", onPointerUp);
          canvas.removeEventListener("pointerleave", onPointerUp);
          canvas.removeEventListener("wheel", onWheel);
        });

        const keyLight = new pc.Entity("keyLight");
        keyLight.addComponent("light", {
          type: "directional",
          color: new pc.Color(1, 1, 1),
          intensity: 2,
        });
        keyLight.setEulerAngles(45, 30, 0);
        app.root.addChild(keyLight);

        const rimLight = new pc.Entity("rimLight");
        rimLight.addComponent("light", {
          type: "omni",
          color: new pc.Color(0.13, 0.83, 0.93),
          intensity: 2,
          range: 30,
        });
        rimLight.setPosition(-5, 3, -4);
        app.root.addChild(rimLight);

        const material = new pc.StandardMaterial();
        material.diffuse = new pc.Color(0.39, 0.4, 0.95);
        material.useMetalness = true;
        material.metalness = 0.85;
        material.gloss = 0.82;
        material.update();

        const torus = new pc.Entity("torus");
        torus.addComponent("render", { type: "torus" });
        torus.render!.material = material;
        torus.setLocalScale(2, 2, 2);
        app.root.addChild(torus);

        const floorMaterial = new pc.StandardMaterial();
        floorMaterial.diffuse = new pc.Color(0.07, 0.07, 0.1);
        floorMaterial.useMetalness = true;
        floorMaterial.metalness = 0.1;
        floorMaterial.gloss = 0.1;
        floorMaterial.update();

        const floor = new pc.Entity("floor");
        floor.addComponent("render", { type: "plane" });
        floor.render!.material = floorMaterial;
        floor.setLocalScale(12, 1, 12);
        floor.setPosition(0, -2, 0);
        app.root.addChild(floor);

        app.on("update", (dt: number) => {
          torus.rotate(dt * 18, dt * 27, 0);
          if (autoRotate) yaw += dt * 8 * pc.math.DEG_TO_RAD;

          const cosPitch = Math.cos(pitch);
          camera.setPosition(
            target.x + distance * cosPitch * Math.sin(yaw),
            target.y + distance * Math.sin(pitch),
            target.z + distance * cosPitch * Math.cos(yaw),
          );
          camera.lookAt(target.x, target.y, target.z);
        });

        resize();
        app.start();
        resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(mount);
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "Failed to init device");
      }
    };

    init();

    return () => {
      disposed = true;
      resizeObserver?.disconnect();
      detachers.forEach((detach) => detach());
      app?.destroy();
    };
  }, []);

  return (
    <div className="relative h-full w-full">
      <canvas ref={canvasRef} className="block h-full w-full outline-none" />
      <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
        <span className="inline-block h-2 w-2 rounded-full bg-fuchsia-400" />
        PlayCanvas · {error ? "error" : backend}
      </div>
    </div>
  );
}
