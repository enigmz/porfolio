"use client";

import { useEffect, useRef, useState } from "react";
import * as pc from "playcanvas";

const SIDE = 24;
const SPACING = 0.55;

/**
 * A grid of cubes animated by a travelling sine wave, rendered through a
 * WebGPU graphics device (WebGL2 fallback) with a custom orbit controller.
 */
export default function WaveField() {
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
          deviceTypes: [pc.DEVICETYPE_WEBGPU],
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

        // Custom orbit controller (drag to rotate, wheel to zoom).
        const target = new pc.Vec3(0, 0, 0);
        const start = new pc.Vec3(0, 11, 18);
        let distance = start.length();
        let yaw = Math.atan2(start.x, start.z);
        let pitch = Math.asin(start.y / distance);
        let autoRotate = true;
        let dragging = false;
        let lastX = 0;
        let lastY = 0;

        const minPitch = 5 * pc.math.DEG_TO_RAD;
        const maxPitch = 85 * pc.math.DEG_TO_RAD;
        const minDistance = 8;
        const maxDistance = 40;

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
            Math.min(maxDistance, distance + e.deltaY * 0.02),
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

        const key = new pc.Entity("key");
        key.addComponent("light", {
          type: "directional",
          color: new pc.Color(1, 1, 1),
          intensity: 2,
        });
        key.setEulerAngles(55, 30, 0);
        app.root.addChild(key);

        const rim = new pc.Entity("rim");
        rim.addComponent("light", {
          type: "omni",
          color: new pc.Color(0.13, 0.83, 0.93),
          intensity: 3,
          range: 50,
        });
        rim.setPosition(-6, 5, -6);
        app.root.addChild(rim);

        const material = new pc.StandardMaterial();
        material.diffuse = new pc.Color(0.3, 0.45, 0.9);
        material.useMetalness = true;
        material.metalness = 0.6;
        material.gloss = 0.65;
        material.update();

        const half = (SIDE - 1) / 2;
        const cells: { entity: pc.Entity; x: number; z: number; d: number }[] = [];

        for (let xi = 0; xi < SIDE; xi++) {
          for (let zi = 0; zi < SIDE; zi++) {
            const x = (xi - half) * SPACING;
            const z = (zi - half) * SPACING;
            const d = Math.hypot(x, z);
            const entity = new pc.Entity(`cube${xi}-${zi}`);
            entity.addComponent("render", { type: "box" });
            entity.render!.material = material;
            entity.setLocalScale(0.35, 0.35, 0.35);
            entity.setLocalPosition(x, 0, z);
            app.root.addChild(entity);
            cells.push({ entity, x, z, d });
          }
        }

        let elapsed = 0;
        app.on("update", (dt: number) => {
          elapsed += dt;
          const t = elapsed * 2.2;
          for (const cell of cells) {
            cell.entity.setLocalPosition(
              cell.x,
              Math.sin(cell.d * 1.1 - t) * 0.8,
              cell.z,
            );
          }

          if (autoRotate) yaw += dt * 6 * pc.math.DEG_TO_RAD;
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
