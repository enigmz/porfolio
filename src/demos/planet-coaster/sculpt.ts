import { TERRAIN_SEGMENTS, TERRAIN_SIZE, type SculptToolId } from "./config";

export const HEIGHT_MIN = -10;
export const HEIGHT_MAX = 22;
export const HEIGHT_COLS = TERRAIN_SEGMENTS + 1;
const COLS = HEIGHT_COLS;

export function createHeightField() {
  return new Float32Array(COLS * COLS);
}

export function brushFalloff(dist: number, radius: number, hardness: number) {
  if (radius <= 0 || dist >= radius) return 0;
  const t = dist / radius;
  const inner = (hardness / 100) * 0.9;
  if (t <= inner) return 1;
  const u = (t - inner) / Math.max(1e-4, 1 - inner);
  return (1 - u) * (1 - u);
}

function hash2(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function sampleHeight(heights: Float32Array, ix: number, iy: number) {
  const x = Math.max(0, Math.min(COLS - 1, ix));
  const y = Math.max(0, Math.min(COLS - 1, iy));
  return heights[y * COLS + x];
}

function neighborAverage(heights: Float32Array, ix: number, iy: number) {
  let sum = 0;
  let count = 0;
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      if (ox === 0 && oy === 0) continue;
      const x = ix + ox;
      const y = iy + oy;
      if (x < 0 || y < 0 || x >= COLS || y >= COLS) continue;
      sum += heights[y * COLS + x];
      count += 1;
    }
  }
  return count ? sum / count : heights[iy * COLS + ix];
}

export type SculptStroke = {
  centerHeight: number;
  dirX: number;
  dirZ: number;
};

export function heightAtUv(heights: Float32Array, uvx: number, uvy: number) {
  const fx = uvx * TERRAIN_SEGMENTS;
  const fy = (1 - uvy) * TERRAIN_SEGMENTS;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const a = sampleHeight(heights, x0, y0);
  const b = sampleHeight(heights, x0 + 1, y0);
  const c = sampleHeight(heights, x0, y0 + 1);
  const d = sampleHeight(heights, x0 + 1, y0 + 1);
  return a * (1 - tx) * (1 - ty) + b * tx * (1 - ty) + c * (1 - tx) * ty + d * tx * ty;
}

export function applySculpt(
  heights: Float32Array,
  uvx: number,
  uvy: number,
  radiusWorld: number,
  intensity: number,
  hardness: number,
  tool: SculptToolId,
  dt: number,
  stroke: SculptStroke,
) {
  const radius = Math.max(radiusWorld, 0.35);
  const cx = uvx * TERRAIN_SEGMENTS;
  const cy = (1 - uvy) * TERRAIN_SEGMENTS;
  const radiusSeg = (radius / TERRAIN_SIZE) * TERRAIN_SEGMENTS;
  const minX = Math.max(0, Math.floor(cx - radiusSeg));
  const maxX = Math.min(COLS - 1, Math.ceil(cx + radiusSeg));
  const minY = Math.max(0, Math.floor(cy - radiusSeg));
  const maxY = Math.min(COLS - 1, Math.ceil(cy + radiusSeg));
  const amount = (intensity / 100) * dt;
  const dirLen = Math.hypot(stroke.dirX, stroke.dirZ);
  const nx = dirLen > 0.001 ? -stroke.dirZ / dirLen : 0;
  const nz = dirLen > 0.001 ? stroke.dirX / dirLen : 0;
  const source = tool === "smooth" || tool === "erode" ? heights.slice() : heights;

  for (let iy = minY; iy <= maxY; iy++) {
    for (let ix = minX; ix <= maxX; ix++) {
      const dx = ix - cx;
      const dy = iy - cy;
      const distSeg = Math.hypot(dx, dy);
      const distWorld = (distSeg / TERRAIN_SEGMENTS) * TERRAIN_SIZE;
      const weight = brushFalloff(distWorld, radius, hardness);
      if (weight <= 0.001) continue;
      const index = iy * COLS + ix;
      const current = source[index];
      let next = current;

      if (tool === "raise") {
        next = current + amount * 18 * weight;
      } else if (tool === "sink") {
        next = current - amount * 18 * weight;
      } else if (tool === "smooth") {
        next = current + (neighborAverage(source, ix, iy) - current) * weight * Math.min(1, amount * 10);
      } else if (tool === "plateau") {
        next = current + (stroke.centerHeight - current) * weight * Math.min(1, amount * 10);
      } else if (tool === "peak") {
        next = current + amount * 24 * weight * weight;
      } else if (tool === "erode") {
        const avg = neighborAverage(source, ix, iy);
        const lap = current - avg;
        next = current - lap * weight * Math.min(1, amount * 12) - amount * 2.4 * weight;
      } else if (tool === "ridge") {
        const worldX = (ix / TERRAIN_SEGMENTS - 0.5) * TERRAIN_SIZE;
        const worldZ = (iy / TERRAIN_SEGMENTS - 0.5) * TERRAIN_SIZE;
        const hitX = (uvx - 0.5) * TERRAIN_SIZE;
        const hitZ = (0.5 - uvy) * TERRAIN_SIZE;
        const perp = dirLen > 0.001 ? Math.abs((worldX - hitX) * nx + (worldZ - hitZ) * nz) : distWorld;
        const ridgeWeight = brushFalloff(perp, radius * 0.45, hardness) * weight;
        next = current + amount * 20 * ridgeWeight;
      } else if (tool === "noise") {
        const n = hash2(ix * 0.37 + current, iy * 0.41) * 2 - 1;
        next = current + n * amount * 10 * weight;
      }

      heights[index] = Math.max(HEIGHT_MIN, Math.min(HEIGHT_MAX, next));
    }
  }
}

export function writeHeightsToTexture(heights: Float32Array, pixels: Float32Array) {
  for (let i = 0; i < heights.length; i++) pixels[i * 4] = heights[i];
}
