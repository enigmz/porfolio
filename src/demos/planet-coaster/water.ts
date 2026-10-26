import * as THREE from "three/webgpu";
import {
  abs,
  cameraPosition,
  cos,
  float,
  mix,
  normalize,
  positionLocal,
  positionWorld,
  pow,
  saturate,
  sin,
  smoothstep,
  texture,
  time,
  uniform,
  uv,
  vec2,
  vec3,
} from "three/tsl";
import { HEIGHT_COLS, HEIGHT_MAX } from "./sculpt";
import { TERRAIN_SEGMENTS, TERRAIN_SIZE, WATER_TYPES, type WaterTypeId } from "./config";

const COLS = HEIGHT_COLS;
const QUEUE = new Int32Array(COLS * COLS);
const VISITED = new Uint8Array(COLS * COLS);
const MAX_BODIES = 6;

export type WaterType = (typeof WATER_TYPES)[number];

export type WaterBody = {
  level: number;
  mask: Uint8Array;
  typeId: WaterTypeId;
  mesh: THREE.Mesh;
  dispose: () => void;
};

export function uvToCell(uvx: number, uvy: number) {
  const ix = Math.max(0, Math.min(COLS - 1, Math.round(uvx * TERRAIN_SEGMENTS)));
  const iy = Math.max(0, Math.min(COLS - 1, Math.round((1 - uvy) * TERRAIN_SEGMENTS)));
  return { ix, iy };
}

function flood(heights: Float32Array, sx: number, sy: number, level: number) {
  VISITED.fill(0);
  const start = sy * COLS + sx;
  if (heights[start] >= level) return { overflow: true, count: 0 };

  let head = 0;
  let tail = 0;
  QUEUE[tail++] = start;
  VISITED[start] = 1;
  let count = 0;
  let overflow = false;
  const limit = Math.floor(COLS * COLS * 0.22);

  while (head < tail) {
    const index = QUEUE[head++];
    const ix = index % COLS;
    const iy = (index / COLS) | 0;
    count += 1;
    if (ix === 0 || iy === 0 || ix === COLS - 1 || iy === COLS - 1) overflow = true;
    if (count > limit) return { overflow: true, count };

    const tryPush = (nx: number, ny: number) => {
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= COLS) return;
      const next = ny * COLS + nx;
      if (VISITED[next] || heights[next] >= level) return;
      VISITED[next] = 1;
      QUEUE[tail++] = next;
    };
    tryPush(ix - 1, iy);
    tryPush(ix + 1, iy);
    tryPush(ix, iy - 1);
    tryPush(ix, iy + 1);
  }

  return { overflow, count };
}

export function findBasin(heights: Float32Array, uvx: number, uvy: number) {
  const { ix, iy } = uvToCell(uvx, uvy);
  const startH = heights[iy * COLS + ix];
  const seed = startH + 0.12;
  const first = flood(heights, ix, iy, seed);
  if (first.overflow || first.count < 18) return null;

  let lo = seed;
  let hi = Math.min(HEIGHT_MAX - 0.08, startH + 16);
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) * 0.5;
    const result = flood(heights, ix, iy, mid);
    if (result.overflow) hi = mid;
    else lo = mid;
  }

  const level = lo - 0.06;
  if (level <= startH + 0.05) return null;
  const filled = flood(heights, ix, iy, level);
  if (filled.overflow || filled.count < 18) return null;

  const mask = new Uint8Array(COLS * COLS);
  for (let i = 0; i < VISITED.length; i++) {
    if (VISITED[i]) mask[i] = 255;
  }
  return { level, mask, count: filled.count };
}

export function waterBodyAt(bodies: WaterBody[], heights: Float32Array, uvx: number, uvy: number) {
  const { ix, iy } = uvToCell(uvx, uvy);
  const index = iy * COLS + ix;
  const height = heights[index];
  for (let i = bodies.length - 1; i >= 0; i--) {
    const body = bodies[i];
    if (body.mask[index] > 0 && height < body.level - 0.01) return body;
  }
  return null;
}

function createMaskMap(mask: Uint8Array) {
  const pixels = new Uint8Array(COLS * COLS * 4);
  for (let i = 0; i < mask.length; i++) pixels[i * 4] = mask[i];
  const map = new THREE.DataTexture(pixels, COLS, COLS, THREE.RGBAFormat);
  map.flipY = false;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearFilter;
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.colorSpace = THREE.NoColorSpace;
  map.generateMipmaps = false;
  map.needsUpdate = true;
  return map;
}

export function createWaterBody(
  heightMap: THREE.Texture,
  type: WaterType,
  level: number,
  mask: Uint8Array,
): WaterBody {
  const maskMap = createMaskMap(mask);
  const waterLevelU = uniform(level);
  const deepU = uniform(new THREE.Color(type.color));
  const shallowU = uniform(new THREE.Color(type.shallow));
  const skyU = uniform(new THREE.Color(type.highlight));
  const opacityU = uniform(type.opacity);
  const roughnessU = uniform(type.roughness);
  const waveU = uniform(type.wave);
  const heightUv = vec2(uv().x, float(1).sub(uv().y));
  const terrainH = texture(heightMap, heightUv).r;
  const wet = texture(maskMap, heightUv).r;
  const depth = saturate(waterLevelU.sub(terrainH).div(5.5));
  const shore = smoothstep(0.02, 0.22, waterLevelU.sub(terrainH));
  const visible = wet.mul(shore);
  const twoPi = 6.283185;
  const swellUv = uv().mul(16);
  const s1 = swellUv.x.mul(twoPi).add(swellUv.y.mul(twoPi * 0.32)).add(time.mul(1.55));
  const s2 = swellUv.x.mul(-twoPi * 0.68).add(swellUv.y.mul(twoPi)).add(time.mul(1.18));
  const s3 = swellUv.x.mul(twoPi * 1.45).add(swellUv.y.mul(-twoPi * 0.9)).add(time.mul(1.9));
  const swell = sin(s1)
    .mul(0.55)
    .add(sin(s2).mul(0.32))
    .add(sin(s3).mul(0.13))
    .mul(waveU);
  const rippleUv = uv().mul(36);
  const r1 = rippleUv.x.mul(twoPi).add(rippleUv.y.mul(twoPi * 0.4)).add(time.mul(2.4));
  const r2 = rippleUv.x.mul(-twoPi * 0.7).add(rippleUv.y.mul(twoPi)).add(time.mul(1.85));
  const du = cos(s1)
    .mul(twoPi * 16 * 0.55)
    .add(cos(s2).mul(-twoPi * 0.68 * 16 * 0.32))
    .add(cos(s3).mul(twoPi * 1.45 * 16 * 0.13))
    .mul(waveU)
    .add(cos(r1).mul(0.35));
  const dv = cos(s1)
    .mul(twoPi * 0.32 * 16 * 0.55)
    .add(cos(s2).mul(twoPi * 16 * 0.32))
    .add(cos(s3).mul(-twoPi * 0.9 * 16 * 0.13))
    .mul(waveU)
    .add(cos(r2).mul(0.28));
  const waveNormal = normalize(vec3(du.mul(-0.018), float(1), dv.mul(-0.018)));
  const viewDir = normalize(cameraPosition.sub(positionWorld));
  const fresnel = pow(float(1).sub(saturate(abs(waveNormal.dot(viewDir)))), float(3.2));
  const body = mix(shallowU, deepU, pow(depth, float(0.72)));
  const color = mix(body, skyU, fresnel.mul(0.5));
  const lightDir = normalize(vec3(0.42, 0.82, 0.28));
  const spec = pow(saturate(waveNormal.dot(normalize(lightDir.add(viewDir)))), float(48)).mul(0.28);

  const material = new THREE.MeshStandardNodeMaterial({
    transparent: true,
    depthWrite: true,
    side: THREE.FrontSide,
    metalness: 0.04,
  });
  material.colorNode = color.add(skyU.mul(spec));
  material.opacityNode = visible.mul(opacityU);
  material.positionNode = positionLocal.add(vec3(0, swell, 0));
  material.normalNode = waveNormal;
  material.roughnessNode = roughnessU;
  material.alphaTest = 0.05;

  const geometry = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, 192, 192);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = level + 0.03;
  mesh.renderOrder = 3;
  mesh.receiveShadow = true;
  mesh.name = "water";

  return {
    level,
    mask,
    typeId: type.id,
    mesh,
    dispose() {
      geometry.dispose();
      material.dispose();
      maskMap.dispose();
    },
  };
}

export function capWaterBodies(bodies: WaterBody[], scene: THREE.Scene) {
  while (bodies.length > MAX_BODIES) {
    const oldest = bodies.shift();
    if (!oldest) break;
    scene.remove(oldest.mesh);
    oldest.dispose();
  }
}
