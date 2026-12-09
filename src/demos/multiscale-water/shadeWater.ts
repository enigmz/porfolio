import * as THREE from "three/webgpu";
import {
  abs,
  cameraPosition,
  cos,
  cross,
  exp,
  float,
  Fn,
  getViewPosition,
  max,
  mix,
  normalize,
  positionLocal,
  positionWorld,
  pow,
  saturate,
  sin,
  smoothstep,
  time,
  uv,
  vec2,
  vec3,
  vec4,
  viewportSize,
} from "three/tsl";

const DEEP = new THREE.Color(0x156a78);
const SHALLOW = new THREE.Color(0x2a9b8f);
const SKY = new THREE.Color(0xc9e7ea);

type TexNode = {
  sample: (uvNode: unknown) => { r: { toVar: () => unknown }; rgb: { toVar: () => unknown }; a: unknown };
};

export function createWaterComposite({
  background,
  depthNode,
  coverage,
  spray,
  invProj,
  debug,
}: {
  background: TexNode;
  depthNode: TexNode;
  coverage: TexNode;
  spray: TexNode;
  invProj: unknown;
  debug: unknown;
}) {
  const skyU = vec3(SKY.r, SKY.g, SKY.b);

  return Fn(() => {
    const uv0 = uv();
    const texel = vec2(float(1).div(viewportSize.x), float(1).div(viewportSize.y)).mul(7.5);
    const sceneColor = background.sample(uv0).rgb.toVar();

    const sampleCover = (coord: unknown) => coverage.sample(coord).r;
    const thick = sampleCover(uv0)
      .mul(0.28)
      .add(sampleCover(uv0.add(vec2(texel.x, 0))).mul(0.14))
      .add(sampleCover(uv0.add(vec2(texel.x.negate(), 0))).mul(0.14))
      .add(sampleCover(uv0.add(vec2(0, texel.y))).mul(0.14))
      .add(sampleCover(uv0.add(vec2(0, texel.y.negate()))).mul(0.14))
      .add(sampleCover(uv0.add(vec2(texel.x, texel.y))).mul(0.08))
      .add(sampleCover(uv0.add(vec2(texel.x.negate(), texel.y))).mul(0.08))
      .toVar();
    const waterMask = smoothstep(float(0.02), float(0.28), thick).toVar();

    const sampleDepth = (coord: unknown) => depthNode.sample(coord).r;
    const depth = sampleDepth(uv0).toVar();
    const dR = sampleDepth(uv0.add(vec2(texel.x, 0)));
    const dU = sampleDepth(uv0.add(vec2(0, texel.y)));
    const viewPos = getViewPosition(uv0, depth, invProj).toVar();
    const pR = getViewPosition(uv0.add(vec2(texel.x, 0)), dR, invProj);
    const pU = getViewPosition(uv0.add(vec2(0, texel.y)), dU, invProj);
    const nDepth = normalize(cross(pR.sub(viewPos), pU.sub(viewPos)));
    const tR = sampleCover(uv0.add(vec2(texel.x, 0)));
    const tU = sampleCover(uv0.add(vec2(0, texel.y)));
    const nThick = normalize(vec3(thick.sub(tR).mul(8), thick.sub(tU).mul(8), float(1)));
    const nView = normalize(mix(nDepth, nThick, float(0.72))).toVar();
    const viewDir = normalize(viewPos.negate());
    const facing = saturate(nView.dot(viewDir));
    const fresnel = pow(float(1).sub(facing), float(4.2));

    const refractUv = uv0.add(nView.xy.mul(0.09).mul(waterMask));
    const refracted = background.sample(refractUv).rgb.toVar();
    const beer = exp(thick.mul(vec3(-0.7, -0.2, -0.22))).toVar();
    const tinted = refracted.mul(vec3(0.42, 0.82, 0.78));
    const absorbed = tinted.mul(beer);

    const sky = mix(vec3(0.35, 0.62, 0.78), skyU, saturate(nView.y.mul(0.5).add(0.5)));
    const halfDir = normalize(viewDir.add(normalize(vec3(-0.35, 0.82, 0.44))));
    const spec = pow(saturate(nView.dot(halfDir)), float(120)).mul(0.45);
    const foam = smoothstep(float(0.85), float(1.2), thick).mul(0.08);

    const water = mix(absorbed, sky, fresnel.mul(0.32)).add(skyU.mul(spec)).add(vec3(0.85, 0.95, 0.95).mul(foam));
    const mist = spray.sample(uv0);
    const shaded = mix(sceneColor, water, waterMask).add(mist.rgb.mul(max(mist.a, float(0.15))).mul(0.28));
    const raw = mix(sceneColor, vec3(0.1, 0.45, 0.5).mul(waterMask.add(0.2)), waterMask);

    return vec4(mix(shaded, raw, debug), 1);
  })();
}

export function createPoolMesh() {
  const twoPi = 6.283185;
  const swellUv = uv().mul(16);
  const s1 = swellUv.x.mul(twoPi).add(swellUv.y.mul(twoPi * 0.32)).add(time.mul(1.55));
  const s2 = swellUv.x.mul(-twoPi * 0.68).add(swellUv.y.mul(twoPi)).add(time.mul(1.18));
  const s3 = swellUv.x.mul(twoPi * 1.45).add(swellUv.y.mul(-twoPi * 0.9)).add(time.mul(1.9));
  const swell = sin(s1)
    .mul(0.55)
    .add(sin(s2).mul(0.32))
    .add(sin(s3).mul(0.13))
    .mul(0.035)
    .max(float(-0.02));
  const du = cos(s1)
    .mul(0.55)
    .add(cos(s2).mul(-0.32))
    .add(cos(s3).mul(0.13));
  const dv = cos(s1)
    .mul(0.18)
    .add(cos(s2).mul(0.55))
    .add(cos(s3).mul(-0.12));
  const waveNormal = normalize(vec3(du.mul(-0.045), float(1), dv.mul(-0.045)));
  const viewDir = normalize(cameraPosition.sub(positionWorld));
  const fresnel = pow(float(1).sub(saturate(abs(waveNormal.dot(viewDir)))), float(3.2));
  const body = mix(
    vec3(SHALLOW.r, SHALLOW.g, SHALLOW.b),
    vec3(DEEP.r, DEEP.g, DEEP.b),
    float(0.42),
  );
  const skyU = vec3(SKY.r, SKY.g, SKY.b);
  const spec = pow(
    saturate(waveNormal.dot(normalize(vec3(0.42, 0.82, 0.28).add(viewDir)))),
    float(56),
  ).mul(0.32);

  const material = new THREE.MeshStandardNodeMaterial({
    transparent: true,
    depthWrite: true,
    metalness: 0.02,
    roughness: 0.16,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  material.colorNode = mix(body, skyU, fresnel.mul(0.5)).add(skyU.mul(spec));
  material.opacityNode = mix(float(0.55), float(0.82), fresnel);
  material.positionNode = positionLocal.add(vec3(0, swell, 0));
  material.normalNode = waveNormal;

  const geometry = new THREE.CircleGeometry(5.2, 96);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(0, 0.3, 4.6);
  mesh.renderOrder = 2;
  return mesh;
}

export function createSkyMaterial() {
  const material = new THREE.MeshBasicNodeMaterial({
    side: THREE.BackSide,
    depthWrite: false,
  });
  material.colorNode = mix(
    vec3(0.38, 0.66, 0.84),
    vec3(0.62, 0.84, 0.96),
    saturate(positionWorld.y.div(36).add(0.45)),
  );
  return material;
}
