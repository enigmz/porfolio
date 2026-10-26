import { prefersReducedMotion } from "@/lib/motion";
import { colorFromHex } from "./config";

export type Rgb = { r: number; g: number; b: number };

export const COLOR_WASH_DURATION = 1.2;

export function rgbEqual(a: Rgb, b: Rgb) {
  return Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b) < 0.004;
}

export class ColorWash {
  from: Rgb;
  to: Rgb;
  progress = 1;
  time = 0;

  constructor(initial: Rgb) {
    this.from = { ...initial };
    this.to = { ...initial };
  }

  setTarget(next: Rgb) {
    if (rgbEqual(next, this.to)) return;
    const t = this.progress;
    this.from = {
      r: this.from.r + (this.to.r - this.from.r) * t,
      g: this.from.g + (this.to.g - this.from.g) * t,
      b: this.from.b + (this.to.b - this.from.b) * t,
    };
    this.to = { ...next };
    this.progress = prefersReducedMotion() ? 1 : 0;
  }

  update(dt: number) {
    this.time += dt;
    if (this.progress < 1) {
      this.progress = Math.min(1, this.progress + dt / COLOR_WASH_DURATION);
    }
  }
}

export function washFromHex(hex: string) {
  return new ColorWash(colorFromHex(hex));
}

/** Shared GLSL mix used by Babylon (WebGL) and PlayCanvas. */
export const WATER_WASH_GLSL = `
float waterWash(vec3 pos, float progress, float t) {
  float n = sin(pos.x * 3.2 + t * 1.35) * 0.37
    + sin(pos.y * 5.1 - t * 0.95 + pos.z * 2.4) * 0.33
    + sin((pos.x + pos.z) * 1.7 + t * 0.55) * 0.3;
  float ripple = clamp(0.5 + n * 0.5 + pos.y * 0.12, 0.0, 1.0);
  float tide = smoothstep(0.0, 0.92, progress);
  float settle = smoothstep(0.5, 1.0, progress);
  return mix(ripple * tide, 1.0, settle);
}
`;

/** Shared WGSL mix used by Babylon (WebGPU) and PlayCanvas. */
export const WATER_WASH_WGSL = `
fn waterWash(pos: vec3f, progress: f32, t: f32) -> f32 {
  let n = sin(pos.x * 3.2 + t * 1.35) * 0.37
    + sin(pos.y * 5.1 - t * 0.95 + pos.z * 2.4) * 0.33
    + sin((pos.x + pos.z) * 1.7 + t * 0.55) * 0.3;
  let ripple = clamp(0.5 + n * 0.5 + pos.y * 0.12, 0.0, 1.0);
  let tide = smoothstep(0.0, 0.92, progress);
  let settle = smoothstep(0.5, 1.0, progress);
  return mix(ripple * tide, 1.0, settle);
}
`;
