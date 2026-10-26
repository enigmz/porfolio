export type MaterialSettings = {
  color: string;
  metalness: number;
  roughness: number;
  envIntensity: number;
  autoRotate: boolean;
};

export const INITIAL_MATERIAL_SETTINGS: MaterialSettings = {
  color: "#818cf8",
  metalness: 0.85,
  roughness: 0.22,
  envIntensity: 1,
  autoRotate: true,
};

export const MATERIAL_COLOR_PRESETS = [
  "#818cf8",
  "#22d3ee",
  "#f59e0b",
  "#f43f5e",
  "#e5e7eb",
  "#d4a017",
];

export function colorFromHex(hex: string) {
  const value = hex.replace("#", "");
  const n = Number.parseInt(value, 16);
  if (!Number.isFinite(n) || value.length !== 6) {
    return { r: 0.5, g: 0.5, b: 0.56 };
  }
  return {
    r: ((n >> 16) & 255) / 255,
    g: ((n >> 8) & 255) / 255,
    b: (n & 255) / 255,
  };
}
