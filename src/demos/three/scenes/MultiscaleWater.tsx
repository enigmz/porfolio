"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three/webgpu";
import { pass, uniform } from "three/tsl";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import LiveAside, { Slider, Toggle } from "@/components/LiveAside";
import { prefersReducedMotion } from "@/lib/motion";
import {
  CAPACITY,
  CLIFF,
  GEYSER_WELL,
  MultiscaleFlow,
  POOL_Y,
  type SceneKind,
} from "@/demos/multiscale-water/simulate";
import { createPoolMesh, createSkyMaterial, createWaterComposite } from "@/demos/multiscale-water/shadeWater";

type Settings = {
  scene: SceneKind;
  emitRate: number;
  dispersedThreshold: number;
  coupling: number;
  airDrag: number;
  wind: number;
  debugParticles: boolean;
  autoRotate: boolean;
  paused: boolean;
};

const INITIAL: Settings = {
  scene: "waterfall",
  emitRate: 1800,
  dispersedThreshold: 0.06,
  coupling: 0.38,
  airDrag: 0.72,
  wind: 0.35,
  debugParticles: false,
  autoRotate: true,
  paused: false,
};

function poseCamera(camera: THREE.PerspectiveCamera, controls: OrbitControls, scene: SceneKind) {
  if (scene === "waterfall") {
    camera.position.set(9.6, 4.4, 10.2);
    controls.target.set(0, 4.1, 2.1);
  } else {
    camera.position.set(6.2, 3.5, 6.6);
    controls.target.set(0, 2.6, 0);
  }
  controls.update();
}

function buildCliff() {
  const group = new THREE.Group();
  const rock = new THREE.MeshStandardMaterial({
    color: 0x3f3f46,
    roughness: 0.96,
    metalness: 0.04,
  });
  const moss = new THREE.MeshStandardMaterial({
    color: 0x3f4f3a,
    roughness: 0.92,
    metalness: 0.02,
  });

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(CLIFF.xMax - CLIFF.xMin, CLIFF.yMax - CLIFF.yMin, CLIFF.zMax - CLIFF.zMin),
    rock,
  );
  body.position.set(
    (CLIFF.xMin + CLIFF.xMax) * 0.5,
    (CLIFF.yMin + CLIFF.yMax) * 0.5,
    (CLIFF.zMin + CLIFF.zMax) * 0.5,
  );
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(6.9, 0.22, 5.3), moss);
  cap.position.set(0, CLIFF.yMax + 0.04, -2.55);
  cap.receiveShadow = true;
  group.add(cap);

  const lip = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.16, 1.15), rock);
  lip.position.set(0, CLIFF.yMax + 0.08, -0.42);
  group.add(lip);

  return group;
}

function buildBasin() {
  const group = new THREE.Group();
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x292524,
    roughness: 0.98,
    metalness: 0.02,
  });
  const ground = new THREE.Mesh(new THREE.BoxGeometry(22, 0.4, 22), groundMat);
  ground.position.set(0, -0.2, 4.2);
  ground.receiveShadow = true;
  group.add(ground);

  const wet = new THREE.Mesh(
    new THREE.CircleGeometry(5.35, 64),
    new THREE.MeshStandardMaterial({
      color: 0x141210,
      roughness: 0.42,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    }),
  );
  wet.rotation.x = -Math.PI / 2;
  wet.position.set(0, 0.02, 4.6);
  wet.receiveShadow = true;
  group.add(wet);
  return group;
}

function buildGeyserGround() {
  const group = new THREE.Group();
  const rock = new THREE.MeshStandardMaterial({
    color: 0x44403c,
    roughness: 0.97,
    metalness: 0.03,
  });
  const ground = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 0.35, 48), rock);
  ground.position.y = -0.18;
  ground.receiveShadow = true;
  group.add(ground);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(GEYSER_WELL + 0.18, 0.16, 10, 32),
    new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.98, metalness: 0.04 }),
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.05;
  group.add(rim);

  const well = new THREE.Mesh(
    new THREE.CircleGeometry(GEYSER_WELL, 24),
    new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 1, metalness: 0 }),
  );
  well.rotation.x = -Math.PI / 2;
  well.position.y = 0.02;
  group.add(well);
  return group;
}

export default function MultiscaleWater() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [backend, setBackend] = useState("initializing…");
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState({ alive: 0, stratified: 0, dispersed: 0 });
  const [settings, setSettings] = useState<Settings>({
    ...INITIAL,
    autoRotate: INITIAL.autoRotate && !prefersReducedMotion(),
  });
  const settingsRef = useRef(settings);
  const patch = (next: Partial<Settings>) => setSettings((current) => ({ ...current, ...next }));

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGPURenderer | null = null;
    let controls: OrbitControls | null = null;
    let pipeline: THREE.RenderPipeline | null = null;
    let disposed = false;
    let statsTimer = 0;

    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
    camera.position.set(9.6, 4.4, 10.2);

    const bgScene = new THREE.Scene();
    bgScene.background = new THREE.Color(0x5aa4c8);

    const fluidScene = new THREE.Scene();
    fluidScene.background = new THREE.Color(0x000000);
    const sprayScene = new THREE.Scene();
    sprayScene.background = new THREE.Color(0x000000);

    const sky = new THREE.Mesh(new THREE.SphereGeometry(48, 24, 16), createSkyMaterial());
    bgScene.add(sky);

    const hemi = new THREE.HemisphereLight(0xbde0fe, 0x292524, 0.95);
    bgScene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.15);
    sun.position.set(-6, 14, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 40;
    sun.shadow.camera.left = -12;
    sun.shadow.camera.right = 12;
    sun.shadow.camera.top = 12;
    sun.shadow.camera.bottom = -12;
    bgScene.add(sun);
    bgScene.add(new THREE.AmbientLight(0x93c5fd, 0.22));

    const waterfallWorld = new THREE.Group();
    waterfallWorld.add(buildCliff());
    waterfallWorld.add(buildBasin());
    waterfallWorld.add(createPoolMesh());
    bgScene.add(waterfallWorld);

    const geyserWorld = buildGeyserGround();
    geyserWorld.visible = false;
    bgScene.add(geyserWorld);

    const dummy = new THREE.Object3D();
    const sphere = new THREE.SphereGeometry(1, 16, 12);

    const sheetMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      depthWrite: true,
    });
    const sheet = new THREE.InstancedMesh(sphere, sheetMat, CAPACITY);
    sheet.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    sheet.frustumCulled = false;
    sheet.count = 0;
    fluidScene.add(sheet);

    const sprayMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const spray = new THREE.InstancedMesh(sphere, sprayMat, CAPACITY);
    spray.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    spray.frustumCulled = false;
    spray.count = 0;
    sprayScene.add(spray);

    const flow = new MultiscaleFlow();
    flow.reset("waterfall");

    const onResize = () => {
      if (!renderer) return;
      const { clientWidth, clientHeight } = mount;
      renderer.setSize(clientWidth, clientHeight, false);
      camera.aspect = clientWidth / Math.max(1, clientHeight);
      camera.updateProjectionMatrix();
    };
    const resizeObserver = new ResizeObserver(onResize);

    const writeParticles = () => {
      let si = 0;
      let di = 0;
      for (let i = 0; i < CAPACITY; i += 1) {
        if (!flow.alive[i]) continue;
        dummy.position.set(flow.px[i], flow.py[i], flow.pz[i]);
        const isSpray = flow.dispersed[i] === 1;
        dummy.scale.setScalar(isSpray ? flow.radius[i] * 0.4 : flow.radius[i] * 2.2);
        dummy.updateMatrix();
        const speed = Math.hypot(flow.vx[i], flow.vy[i], flow.vz[i]);
        if (
          flow.scene === "waterfall" &&
          !isSpray &&
          flow.py[i] < POOL_Y + 0.55 &&
          speed < 3.4
        ) {
          continue;
        }
        if (isSpray) {
          spray.setMatrixAt(di, dummy.matrix);
          di += 1;
        } else {
          sheet.setMatrixAt(si, dummy.matrix);
          si += 1;
        }
      }
      sheet.count = si;
      spray.count = di;
      sheet.instanceMatrix.needsUpdate = true;
      spray.instanceMatrix.needsUpdate = true;
    };

    const init = async () => {
      try {
        renderer = new THREE.WebGPURenderer({ antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        await renderer.init();
        if (disposed) {
          renderer.dispose();
          return;
        }
        const isWebGPU = Boolean(
          (renderer.backend as { isWebGPUBackend?: boolean })?.isWebGPUBackend,
        );
        setBackend(isWebGPU ? "WebGPU" : "WebGL2");
        renderer.domElement.style.display = "block";
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        mount.appendChild(renderer.domElement);

        controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.maxPolarAngle = Math.PI * 0.49;
        controls.minDistance = 4;
        controls.maxDistance = 28;
        poseCamera(camera, controls, "waterfall");

        const bgPass = pass(bgScene, camera);
        const fluidPass = pass(fluidScene, camera, { samples: 1 });
        const sprayPass = pass(sprayScene, camera, { samples: 1 });
        const depthNode = fluidPass.getTextureNode("depth");
        const invProj = uniform(camera.projectionMatrixInverse);
        const debugU = uniform(0);

        pipeline = new THREE.RenderPipeline(renderer);
        pipeline.outputNode = createWaterComposite({
          background: bgPass.getTextureNode("output"),
          depthNode,
          coverage: fluidPass.getTextureNode("output"),
          spray: sprayPass.getTextureNode("output"),
          invProj,
          debug: debugU,
        });

        onResize();
        resizeObserver.observe(mount);

        const timer = new THREE.Timer();
        let sceneKind: SceneKind = "waterfall";
        writeParticles();

        renderer.setAnimationLoop(() => {
          const current = settingsRef.current;
          timer.update();
          const dt = Math.min(timer.getDelta(), 0.05);
          if (current.scene !== sceneKind) {
            sceneKind = current.scene;
            flow.reset(sceneKind);
            waterfallWorld.visible = sceneKind === "waterfall";
            geyserWorld.visible = sceneKind === "geyser";
            bgScene.background = new THREE.Color(sceneKind === "waterfall" ? 0x5aa4c8 : 0x7a93a8);
            if (controls) poseCamera(camera, controls, sceneKind);
          }
          if (!current.paused) {
            flow.step(dt, current);
            writeParticles();
          }
          if (controls) {
            controls.autoRotate = current.autoRotate;
            controls.autoRotateSpeed = sceneKind === "geyser" ? 0.7 : 0.45;
            controls.update();
          }
          invProj.value.copy(camera.projectionMatrixInverse);
          debugU.value = current.debugParticles ? 1 : 0;
          statsTimer += dt;
          if (statsTimer > 0.25) {
            statsTimer = 0;
            setStats({
              alive: flow.aliveCount,
              stratified: flow.stratifiedCount,
              dispersed: flow.dispersedCount,
            });
          }
          pipeline?.render();
        });
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "Failed to init renderer");
      }
    };

    init();

    return () => {
      disposed = true;
      resizeObserver.disconnect();
      controls?.dispose();
      pipeline?.dispose();
      if (renderer) {
        renderer.setAnimationLoop(null);
        renderer.domElement.remove();
        renderer.dispose();
      }
      for (const scene of [bgScene, fluidScene, sprayScene]) {
        scene.traverse((node) => {
          const mesh = node as THREE.Mesh;
          mesh.geometry?.dispose();
          const item = mesh.material;
          if (Array.isArray(item)) item.forEach((entry) => entry.dispose());
          else item?.dispose();
        });
      }
    };
  }, []);

  return (
    <div className="flex h-full min-h-0 w-full">
      <div className="relative min-h-0 min-w-0 flex-1 bg-[#7fb7d4]">
        <div ref={mountRef} className="h-full w-full" />
        <div className="pointer-events-none absolute bottom-4 left-4 flex flex-col gap-2">
          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
            Three.js · {error ? "error" : backend}
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/45 px-3 py-2 text-[11px] text-white/80 backdrop-blur">
            <p className="whitespace-nowrap">
              Sheet <span className="text-cyan-200">{stats.stratified}</span>
              <span className="mx-1.5 text-white/30">·</span>
              Spray <span className="text-amber-200">{stats.dispersed}</span>
            </p>
            <p className="mt-0.5 text-white/50">{stats.alive} particles</p>
          </div>
        </div>
      </div>
      <LiveAside
        title="Multiscale water"
        subtitle="Screen-space fluid from the same particle set"
      >
        <div className="grid grid-cols-2 gap-2">
          <SceneButton
            label="Waterfall"
            active={settings.scene === "waterfall"}
            onClick={() => patch({ scene: "waterfall" })}
          />
          <SceneButton
            label="Geyser"
            active={settings.scene === "geyser"}
            onClick={() => patch({ scene: "geyser" })}
          />
        </div>
        <Slider
          label="Emit rate"
          value={settings.emitRate}
          min={120}
          max={1800}
          step={20}
          format={(value) => `${value | 0}/s`}
          onChange={(emitRate) => patch({ emitRate })}
        />
        <Slider
          label="Dispersed threshold α"
          value={settings.dispersedThreshold}
          min={0.06}
          max={0.55}
          step={0.01}
          onChange={(dispersedThreshold) => patch({ dispersedThreshold })}
        />
        <Slider
          label="Phase coupling"
          value={settings.coupling}
          min={0}
          max={1}
          step={0.01}
          onChange={(coupling) => patch({ coupling })}
        />
        <Slider
          label="Air drag"
          value={settings.airDrag}
          min={0.05}
          max={1.4}
          step={0.01}
          onChange={(airDrag) => patch({ airDrag })}
        />
        <Slider
          label="Wind"
          value={settings.wind}
          min={-2.4}
          max={2.4}
          step={0.05}
          onChange={(wind) => patch({ wind })}
        />
        <Toggle
          label="Raw particles"
          checked={settings.debugParticles}
          onChange={(debugParticles) => patch({ debugParticles })}
        />
        <Toggle
          label="Auto rotate"
          checked={settings.autoRotate}
          onChange={(autoRotate) => patch({ autoRotate })}
        />
        <Toggle label="Pause" checked={settings.paused} onChange={(paused) => patch({ paused })} />
        <p className="text-xs leading-relaxed text-white/55">
          Dense particles are shaded as a single water surface: refraction of the cliff, fresnel
          reflections and beer-law color. Loose particles stay as spray.
        </p>
      </LiveAside>
    </div>
  );
}

function SceneButton({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
        active
          ? "border-white/70 bg-white/15 text-white"
          : "border-white/10 bg-white/5 text-white/70 hover:border-white/25"
      }`}
    >
      {label}
    </button>
  );
}
