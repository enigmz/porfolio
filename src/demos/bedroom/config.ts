import { colorFromHex } from "@/demos/material-lab/config";
import type { CameraOrbit, MaterialEdit, WashingMachineSettings } from "@/demos/washing-machine/config";

export const BEDROOM_MODEL_FILE = "bedroom_2.glb";
export const BEDROOM_HREF = `/model/${encodeURIComponent(BEDROOM_MODEL_FILE)}`;
export const BEDROOM_FIT_SPAN = 3.2;

export type BedroomSettings = WashingMachineSettings;

export const INITIAL_BEDROOM_ORBIT: CameraOrbit = {
  alpha: 0.027,
  beta: 1.487,
  radius: 0.651,
  targetX: 0.069,
  targetY: -0.948,
  targetZ: 0.226,
};

export const INITIAL_BEDROOM_SETTINGS: BedroomSettings = {
  autoRotate: false,
  envIntensity: 0.1,
  playAnimation: false,
  selected: "",
  materials: {},
};

export const BEDROOM_COLOR_PRESETS = [
  "#f5f0e8",
  "#d6c4a8",
  "#8b7355",
  "#2f3e2e",
  "#c9a227",
  "#e8e1d5",
  "#64748b",
  "#1c1917",
];

export function preferredBedroomMaterial(names: string[]) {
  const preferred = [
    "Leather Fabric 01",
    "Fabric Upholstery 001a",
    "Gold",
    "Statuario Vein Marble",
    "Fabric_017_White",
  ];
  return preferred.find((name) => names.includes(name)) ?? names[0] ?? "";
}

export { colorFromHex };
export type { CameraOrbit, MaterialEdit };
