import * as THREE from "three/webgpu";
import { TERRAIN_SIZE } from "./config";

const LOOK_SPEED = 0.0045;
const WALK_SPEED = 14;
const FAST_SPEED = 32;
const VERTICAL_SPEED = 12;
const MIN_HEIGHT = 1.6;
const MAX_HEIGHT = 80;
const BOUNDS = TERRAIN_SIZE / 2 + 8;

export function attachFlyCamera(camera: THREE.Camera, canvas: HTMLCanvasElement) {
  const euler = new THREE.Euler(0, 0, 0, "YXZ");
  euler.setFromQuaternion(camera.quaternion);
  let yaw = euler.y;
  let pitch = euler.x;
  let looking = false;
  let lastX = 0;
  let lastY = 0;
  const keys = new Set<string>();
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();

  const onContextMenu = (event: Event) => event.preventDefault();
  const onKeyDown = (event: KeyboardEvent) => {
    keys.add(event.code);
  };
  const onKeyUp = (event: KeyboardEvent) => {
    keys.delete(event.code);
  };
  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 2) return;
    looking = true;
    lastX = event.clientX;
    lastY = event.clientY;
    canvas.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent) => {
    if (!looking) return;
    yaw -= (event.clientX - lastX) * LOOK_SPEED;
    pitch -= (event.clientY - lastY) * LOOK_SPEED;
    pitch = Math.max(-1.45, Math.min(1.2, pitch));
    lastX = event.clientX;
    lastY = event.clientY;
  };
  const onPointerUp = (event: PointerEvent) => {
    if (event.button !== 2) return;
    looking = false;
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  };
  const onWheel = (event: WheelEvent) => {
    event.preventDefault();
    euler.set(pitch, yaw, 0, "YXZ");
    camera.quaternion.setFromEuler(euler);
    forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
    camera.position.addScaledVector(forward, -event.deltaY * 0.02);
    clampPosition();
  };

  const clampPosition = () => {
    camera.position.x = Math.max(-BOUNDS, Math.min(BOUNDS, camera.position.x));
    camera.position.z = Math.max(-BOUNDS, Math.min(BOUNDS, camera.position.z));
    camera.position.y = Math.max(MIN_HEIGHT, Math.min(MAX_HEIGHT, camera.position.y));
  };

  canvas.addEventListener("contextmenu", onContextMenu);
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  return {
    update(dt: number) {
      euler.set(pitch, yaw, 0, "YXZ");
      camera.quaternion.setFromEuler(euler);
      const speed = keys.has("ShiftLeft") || keys.has("ShiftRight") ? FAST_SPEED : WALK_SPEED;
      forward.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
      right.set(1, 0, 0).applyQuaternion(camera.quaternion);
      right.y = 0;
      if (right.lengthSq() > 0) right.normalize();

      if (keys.has("KeyW")) camera.position.addScaledVector(forward, speed * dt);
      if (keys.has("KeyS")) camera.position.addScaledVector(forward, -speed * dt);
      if (keys.has("KeyD")) camera.position.addScaledVector(right, speed * dt);
      if (keys.has("KeyA")) camera.position.addScaledVector(right, -speed * dt);
      if (keys.has("KeyE") || keys.has("Space")) camera.position.y += VERTICAL_SPEED * dt;
      if (keys.has("KeyQ")) camera.position.y -= VERTICAL_SPEED * dt;
      clampPosition();
    },
    dispose() {
      canvas.removeEventListener("contextmenu", onContextMenu);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    },
  };
}
