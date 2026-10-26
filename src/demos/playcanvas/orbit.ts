import * as pc from "playcanvas";

export function attachOrbit(
  canvas: HTMLCanvasElement,
  camera: pc.Entity,
  options?: {
    target?: pc.Vec3;
    yaw?: number;
    pitch?: number;
    distance?: number;
    minDistance?: number;
    maxDistance?: number;
    autoRotateSpeed?: number;
  },
) {
  const target = options?.target?.clone() ?? new pc.Vec3();
  let distance = options?.distance ?? 6;
  let minDistance = options?.minDistance ?? 3;
  let maxDistance = options?.maxDistance ?? 14;
  let yaw = options?.yaw ?? 0.7;
  let pitch = options?.pitch ?? 0.42;
  const autoRotateSpeed = options?.autoRotateSpeed ?? 8;
  let dragging = false;
  let mode: "orbit" | "pan" | null = null;
  let lastX = 0;
  let lastY = 0;

  const onContextMenu = (event: Event) => event.preventDefault();
  const onPointerDown = (event: PointerEvent) => {
    if (event.button === 2 || event.button === 1) {
      mode = "pan";
      event.preventDefault();
    } else if (event.button === 0) {
      mode = "orbit";
    } else {
      return;
    }
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    canvas.style.cursor = mode === "pan" ? "move" : "grabbing";
    canvas.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent) => {
    if (!dragging || !mode) return;
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    lastX = event.clientX;
    lastY = event.clientY;
    if (mode === "orbit") {
      yaw += dx * 0.005;
      pitch = Math.max(-0.2, Math.min(1.2, pitch + dy * 0.005));
      return;
    }
    const cosPitch = Math.cos(pitch);
    const sinPitch = Math.sin(pitch);
    const sinYaw = Math.sin(yaw);
    const cosYaw = Math.cos(yaw);
    const scale = (distance / Math.max(1, canvas.clientHeight)) * 1.35;
    target.x += (-cosYaw * dx + -sinPitch * sinYaw * dy) * scale;
    target.y += cosPitch * dy * scale;
    target.z += (sinYaw * dx + -sinPitch * cosYaw * dy) * scale;
  };
  const onPointerUp = (event: PointerEvent) => {
    dragging = false;
    mode = null;
    canvas.style.cursor = "grab";
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  };
  const onWheel = (event: WheelEvent) => {
    event.preventDefault();
    distance = Math.max(minDistance, Math.min(maxDistance, distance + event.deltaY * 0.01));
  };

  canvas.style.cursor = "grab";
  canvas.addEventListener("contextmenu", onContextMenu);
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointerleave", onPointerUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });

  return {
    target,
    wasDrag(dx: number, dy: number) {
      return dx * dx + dy * dy > 16;
    },
    setLimits(min: number, max: number) {
      minDistance = min;
      maxDistance = max;
    },
    getOrbit() {
      let alpha = yaw;
      while (alpha > Math.PI) alpha -= Math.PI * 2;
      while (alpha < -Math.PI) alpha += Math.PI * 2;
      return {
        alpha,
        beta: pitch,
        radius: distance,
        targetX: target.x,
        targetY: target.y,
        targetZ: target.z,
      };
    },
    setOrbit(next: {
      alpha?: number;
      beta?: number;
      radius?: number;
      targetX?: number;
      targetY?: number;
      targetZ?: number;
    }) {
      if (next.alpha != null) yaw = next.alpha;
      if (next.beta != null) pitch = next.beta;
      if (next.radius != null) {
        distance = Math.max(minDistance, Math.min(maxDistance, next.radius));
      }
      if (next.targetX != null) target.x = next.targetX;
      if (next.targetY != null) target.y = next.targetY;
      if (next.targetZ != null) target.z = next.targetZ;
    },
    update(dt: number, autoRotate: boolean) {
      if (autoRotate && !dragging) yaw += dt * autoRotateSpeed * pc.math.DEG_TO_RAD;
      const cosPitch = Math.cos(pitch);
      camera.setPosition(
        target.x + distance * cosPitch * Math.sin(yaw),
        target.y + distance * Math.sin(pitch),
        target.z + distance * cosPitch * Math.cos(yaw),
      );
      camera.lookAt(target.x, target.y, target.z);
    },
    dispose() {
      canvas.removeEventListener("contextmenu", onContextMenu);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointerleave", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
    },
  };
}
