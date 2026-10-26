import { colorFromHex } from "@/demos/material-lab/config";

export const WASHING_MACHINE_FILE = "washing_machine.glb";
export const WASHING_MACHINE_HREF = `/model/${encodeURIComponent(WASHING_MACHINE_FILE)}`;
export const WASHING_MACHINE_FIT_SPAN = 2.4;

export type MaterialEdit = {
  color: string;
  metalness: number;
  roughness: number;
  opacity: number;
  emissive: number;
};

export type CameraOrbit = {
  alpha: number;
  beta: number;
  radius: number;
  targetX?: number;
  targetY?: number;
  targetZ?: number;
};

export const INITIAL_CAMERA_ORBIT: CameraOrbit = {
  alpha: 0.7,
  beta: 1.1,
  radius: 3,
};

export const THREE_WASHER_ORBIT: CameraOrbit = {
  alpha: -1.139,
  beta: 1.203,
  radius: 4.807,
};

export const BABYLON_WASHER_ORBIT: CameraOrbit = {
  alpha: 0.503,
  beta: 1.135,
  radius: 4.115,
};

export const PLAYCANVAS_WASHER_ORBIT: CameraOrbit = {
  alpha: -1.159,
  beta: 0.266,
  radius: 4.018,
};

export function wrapAlpha(value: number) {
  let alpha = value;
  while (alpha > Math.PI) alpha -= Math.PI * 2;
  while (alpha < -Math.PI) alpha += Math.PI * 2;
  return alpha;
}

export function orbitMoved(a: CameraOrbit, b: CameraOrbit) {
  return (
    Math.abs(a.alpha - b.alpha) > 0.002 ||
    Math.abs(a.beta - b.beta) > 0.002 ||
    Math.abs(a.radius - b.radius) > 0.004 ||
    Math.abs((a.targetX ?? 0) - (b.targetX ?? 0)) > 0.002 ||
    Math.abs((a.targetY ?? 0) - (b.targetY ?? 0)) > 0.002 ||
    Math.abs((a.targetZ ?? 0) - (b.targetZ ?? 0)) > 0.002
  );
}

export type WashingMachineSettings = {
  autoRotate: boolean;
  envIntensity: number;
  playAnimation: boolean;
  selected: string;
  materials: Record<string, MaterialEdit>;
};

export const INITIAL_WASHING_MACHINE_SETTINGS: WashingMachineSettings = {
  autoRotate: true,
  envIntensity: 1,
  playAnimation: true,
  selected: "",
  materials: {},
};

export const WASHER_COLOR_PRESETS = [
  "#ffffff",
  "#e5e7eb",
  "#94a3b8",
  "#6366f1",
  "#22d3ee",
  "#f59e0b",
  "#f43f5e",
  "#111118",
];

export { colorFromHex };

export function rgbToHex(r: number, g: number, b: number) {
  const to = (value: number) =>
    Math.round(Math.min(1, Math.max(0, value)) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`;
}

export function materialLabel(name: string) {
  if (name === "washmachine") return "Washer";
  if (name === "ground") return "Ground";
  if (name === "glass") return "Glass";
  return name.replace(/[_-]+/g, " ");
}

export function isGroundMaterial(name: string) {
  return /ground|floor|shadowcatcher|shadow.?catch/i.test(name);
}

export function preferredMaterial(names: string[]) {
  return names.find((name) => name === "washmachine") ?? names[0] ?? "";
}
