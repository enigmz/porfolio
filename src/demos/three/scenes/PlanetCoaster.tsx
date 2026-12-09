"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three/webgpu";
import { TransformControls } from "three/examples/jsm/controls/TransformControls.js";
import { float, normalize, positionLocal, texture, uv, vec2, vec3 } from "three/tsl";
import { attachFlyCamera } from "@/demos/planet-coaster/flyCamera";
import ObjectRadialMenu, { type ObjectEditMode } from "@/demos/planet-coaster/ObjectRadialMenu";
import ObjectsHud from "@/demos/planet-coaster/ObjectsHud";
import TerrainHud from "@/demos/planet-coaster/TerrainHud";
import {
  clonePlaceable,
  findPlaceableRoot,
  getPlaceable,
  loadPlaceableTemplate,
  makeGhost,
} from "@/demos/planet-coaster/placeObjects";
import {
  applySculpt,
  createHeightField,
  HEIGHT_COLS,
  heightAtUv,
  writeHeightsToTexture,
} from "@/demos/planet-coaster/sculpt";
import {
  capWaterBodies,
  createWaterBody,
  findBasin,
  waterBodyAt,
  type WaterBody,
} from "@/demos/planet-coaster/water";
import {
  INITIAL_PLANET_COASTER_SETTINGS,
  SPLAT_RESOLUTION,
  TERRAIN_LAYERS,
  TERRAIN_REPEAT,
  TERRAIN_SEGMENTS,
  TERRAIN_SIZE,
  WATER_TYPES,
  type PlanetCoasterSettings,
} from "@/demos/planet-coaster/config";

const LAYER_COUNT = TERRAIN_LAYERS.length;

function createSplatMaps() {
  const pixels = SPLAT_RESOLUTION * SPLAT_RESOLUTION;
  const splat0 = new Uint8Array(pixels * 4);
  const splat1 = new Uint8Array(pixels * 4);
  for (let i = 0; i < pixels; i++) splat0[i * 4] = 255;
  const map0 = new THREE.DataTexture(splat0, SPLAT_RESOLUTION, SPLAT_RESOLUTION, THREE.RGBAFormat);
  const map1 = new THREE.DataTexture(splat1, SPLAT_RESOLUTION, SPLAT_RESOLUTION, THREE.RGBAFormat);
  for (const map of [map0, map1]) {
    map.flipY = false;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearFilter;
    map.wrapS = THREE.ClampToEdgeWrapping;
    map.wrapT = THREE.ClampToEdgeWrapping;
    map.colorSpace = THREE.NoColorSpace;
    map.generateMipmaps = false;
    map.needsUpdate = true;
  }
  return { splat0, splat1, map0, map1 };
}

function paintSplat(
  splat0: Uint8Array,
  splat1: Uint8Array,
  uvx: number,
  uvy: number,
  radiusUv: number,
  layer: number,
  opacity: number,
) {
  const res = SPLAT_RESOLUTION;
  const cx = uvx * (res - 1);
  const cy = uvy * (res - 1);
  const radius = Math.max(radiusUv * res, 1);
  const radiusSq = radius * radius;
  const minX = Math.max(0, Math.floor(cx - radius));
  const maxX = Math.min(res - 1, Math.ceil(cx + radius));
  const minY = Math.max(0, Math.floor(cy - radius));
  const maxY = Math.min(res - 1, Math.ceil(cy + radius));
  const weights = new Array<number>(LAYER_COUNT);

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const distSq = dx * dx + dy * dy;
      if (distSq > radiusSq) continue;
      const falloff = (1 - Math.sqrt(distSq) / radius) ** 2 * opacity;
      if (falloff <= 0.001) continue;
      const index = (y * res + x) * 4;
      weights[0] = splat0[index] / 255;
      weights[1] = splat0[index + 1] / 255;
      weights[2] = splat0[index + 2] / 255;
      weights[3] = splat0[index + 3] / 255;
      weights[4] = splat1[index] / 255;
      weights[5] = splat1[index + 1] / 255;
      weights[6] = splat1[index + 2] / 255;
      weights[7] = splat1[index + 3] / 255;
      weights[layer] = weights[layer] + falloff * (1 - weights[layer]);
      let other = 0;
      for (let i = 0; i < LAYER_COUNT; i++) {
        if (i !== layer) other += weights[i];
      }
      const rest = Math.max(0, 1 - weights[layer]);
      if (other > 0) {
        const scale = rest / other;
        for (let i = 0; i < LAYER_COUNT; i++) {
          if (i !== layer) weights[i] *= scale;
        }
      }
      splat0[index] = Math.round(weights[0] * 255);
      splat0[index + 1] = Math.round(weights[1] * 255);
      splat0[index + 2] = Math.round(weights[2] * 255);
      splat0[index + 3] = Math.round(weights[3] * 255);
      splat1[index] = Math.round(weights[4] * 255);
      splat1[index + 1] = Math.round(weights[5] * 255);
      splat1[index + 2] = Math.round(weights[6] * 255);
      splat1[index + 3] = Math.round(weights[7] * 255);
    }
  }
}

function loadTexture(href: string) {
  return new Promise<THREE.Texture>((resolve, reject) => {
    new THREE.TextureLoader().load(href, resolve, undefined, reject);
  });
}

function createHeightMap() {
  const pixels = new Float32Array(HEIGHT_COLS * HEIGHT_COLS * 4);
  const map = new THREE.DataTexture(pixels, HEIGHT_COLS, HEIGHT_COLS, THREE.RGBAFormat, THREE.FloatType);
  map.flipY = false;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearFilter;
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.colorSpace = THREE.NoColorSpace;
  map.generateMipmaps = false;
  map.needsUpdate = true;
  return { pixels, map };
}

function createBrushCursor() {
  const group = new THREE.Group();
  const makeMat = (color: number, opacity = 1) =>
    new THREE.MeshBasicMaterial({
      color,
      transparent: opacity < 1,
      opacity,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
    });
  const fill = new THREE.Mesh(new THREE.CircleGeometry(0.5, 72), makeMat(0x5ce1ff, 0.28));
  const outline = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.5, 72), makeMat(0xffffff));
  const inner = new THREE.Mesh(new THREE.RingGeometry(0.43, 0.46, 72), makeMat(0x082033));
  for (const mesh of [fill, inner, outline]) {
    mesh.rotation.x = -Math.PI / 2;
    mesh.renderOrder = 20;
    group.add(mesh);
  }
  const hub = new THREE.Mesh(new THREE.CircleGeometry(0.04, 24), makeMat(0xffffff));
  hub.rotation.x = -Math.PI / 2;
  hub.position.y = 0.03;
  hub.renderOrder = 21;
  group.add(hub);
  group.visible = false;
  group.renderOrder = 20;
  return group;
}

export default function PlanetCoaster() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [backend, setBackend] = useState("initializing…");
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<PlanetCoasterSettings>(INITIAL_PLANET_COASTER_SETTINGS);
  const [objectEdit, setObjectEdit] = useState<{ mode: ObjectEditMode; id: string } | null>(null);
  const settingsRef = useRef(settings);
  const objectEditRef = useRef(objectEdit);
  const radialRef = useRef<HTMLDivElement>(null);
  const transformRef = useRef<TransformControls | null>(null);
  const deselectRef = useRef<() => void>(() => {});
  const patch = (next: Partial<PlanetCoasterSettings>) =>
    setSettings((current) => ({ ...current, ...next }));

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    objectEditRef.current = objectEdit;
    if (transformRef.current && objectEdit) transformRef.current.mode = objectEdit.mode;
  }, [objectEdit]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGPURenderer | null = null;
    let fly: ReturnType<typeof attachFlyCamera> | null = null;
    let transform: TransformControls | null = null;
    let disposed = false;
    let detachPointers: (() => void) | null = null;
    const waterBodies: WaterBody[] = [];
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x8ec7e8);
    scene.fog = new THREE.Fog(0x8ec7e8, 90, 320);

    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 500);
    camera.position.set(0, 28, 48);
    camera.lookAt(0, 0, 0);

    const onResize = () => {
      if (!renderer) return;
      const { clientWidth, clientHeight } = mount;
      renderer.setSize(clientWidth, clientHeight, false);
      camera.aspect = clientWidth / Math.max(1, clientHeight);
      camera.updateProjectionMatrix();
    };
    const resizeObserver = new ResizeObserver(onResize);

    const init = async () => {
      try {
        renderer = new THREE.WebGPURenderer({ antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.shadowMap.enabled = true;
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

        fly = attachFlyCamera(camera, renderer.domElement);
        transform = new TransformControls(camera, renderer.domElement);
        transform.size = 0.95;
        transform.space = "world";
        transform.detach();
        transformRef.current = transform;
        scene.add(transform.getHelper());

        const hemi = new THREE.HemisphereLight(0xcfe9ff, 0x6b5a3c, 1.05);
        scene.add(hemi);
        const sun = new THREE.DirectionalLight(0xfff4d6, 1.8);
        sun.position.set(40, 70, 28);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        sun.shadow.camera.left = -110;
        sun.shadow.camera.right = 110;
        sun.shadow.camera.top = 110;
        sun.shadow.camera.bottom = -110;
        sun.shadow.camera.far = 220;
        scene.add(sun);

        const albedos = await Promise.all(TERRAIN_LAYERS.map((layer) => loadTexture(layer.href)));
        if (disposed) return;
        for (const map of albedos) {
          map.colorSpace = THREE.SRGBColorSpace;
          map.wrapS = THREE.RepeatWrapping;
          map.wrapT = THREE.RepeatWrapping;
          map.anisotropy = 8;
          map.needsUpdate = true;
        }

        const { splat0, splat1, map0, map1 } = createSplatMaps();
        const { pixels: heightPixels, map: heightMap } = createHeightMap();
        const heights = createHeightField();
        const tiled = uv().mul(TERRAIN_REPEAT);
        const s0 = texture(map0, uv());
        const s1 = texture(map1, uv());
        const layers = albedos.map((map) => texture(map, tiled).rgb);
        const weights = [s0.r, s0.g, s0.b, s0.a, s1.r, s1.g, s1.b, s1.a];
        let color = layers[0].mul(weights[0]);
        for (let i = 1; i < layers.length; i++) color = color.add(layers[i].mul(weights[i]));

        const texel = 1 / HEIGHT_COLS;
        const heightUv = vec2(uv().x, float(1).sub(uv().y));
        const heightValue = texture(heightMap, heightUv).r;
        const heightLeft = texture(heightMap, heightUv.add(vec2(-texel, 0))).r;
        const heightRight = texture(heightMap, heightUv.add(vec2(texel, 0))).r;
        const heightDown = texture(heightMap, heightUv.add(vec2(0, -texel))).r;
        const heightUp = texture(heightMap, heightUv.add(vec2(0, texel))).r;
        const spacing = TERRAIN_SIZE / TERRAIN_SEGMENTS;

        const material = new THREE.MeshStandardNodeMaterial({
          metalness: 0,
          roughness: 0.92,
        });
        material.colorNode = color;
        material.positionNode = positionLocal.add(vec3(0, heightValue, 0));
        material.normalNode = normalize(vec3(heightLeft.sub(heightRight), float(spacing * 2), heightDown.sub(heightUp)));

        const geometry = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, TERRAIN_SEGMENTS, TERRAIN_SEGMENTS);
        geometry.rotateX(-Math.PI / 2);
        const terrain = new THREE.Mesh(geometry, material);
        terrain.receiveShadow = true;
        terrain.castShadow = true;
        terrain.name = "terrain";
        scene.add(terrain);

        const brush = createBrushCursor();
        const brushFill = brush.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
        scene.add(brush);

        const raycaster = new THREE.Raycaster();
        const pointer = new THREE.Vector2();
        let stroking = false;
        let lastPointer: PointerEvent | null = null;
        let lastUv = { x: 0, y: 0 };
        let stroke = { centerHeight: 0, dirX: 0, dirZ: 0 };

        const hitTerrain = (event: PointerEvent) => {
          const rect = renderer!.domElement.getBoundingClientRect();
          pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
          pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointer, camera);
          const hits = raycaster.intersectObject(terrain);
          return hits[0] ?? null;
        };

        const canPaint = () => {
          const current = settingsRef.current;
          return current.editTerrain && current.tab === "paint";
        };
        const canSculpt = () => {
          const current = settingsRef.current;
          return current.editTerrain && current.tab === "sculpt";
        };
        const canWater = () => {
          const current = settingsRef.current;
          return current.editTerrain && current.tab === "water";
        };
        const canPlace = () => {
          const current = settingsRef.current;
          return current.placeObjects && Boolean(current.selectedModelId);
        };

        let ghost: THREE.Object3D | null = null;
        let ghostModelId: string | null = null;
        let ghostToken = 0;
        let selectedObject: THREE.Object3D | null = null;
        const placed: THREE.Object3D[] = [];
        const worldBox = new THREE.Box3();
        const worldCenter = new THREE.Vector3();

        const snapToTerrain = (object: THREE.Object3D, hit: THREE.Intersection) => {
          if (!hit.uv) return;
          object.position.set(hit.point.x, heightAtUv(heights, hit.uv.x, hit.uv.y), hit.point.z);
          object.visible = true;
        };

        const disposeGhostObject = (object: THREE.Object3D) => {
          object.traverse((node) => {
            const mesh = node as THREE.Mesh;
            if (!mesh.isMesh) return;
            const material = mesh.material;
            if (Array.isArray(material)) material.forEach((item) => item.dispose());
            else material.dispose();
          });
          scene.remove(object);
        };

        const clearGhost = () => {
          ghostToken += 1;
          if (ghost) disposeGhostObject(ghost);
          ghost = null;
          ghostModelId = null;
          for (const child of [...scene.children]) {
            if (child.userData.placementGhost && child !== ghost) disposeGhostObject(child);
          }
        };

        const updateGhost = (hit: THREE.Intersection | null) => {
          if (!ghost) return;
          if (!hit?.uv) {
            ghost.visible = false;
            return;
          }
          snapToTerrain(ghost, hit);
        };

        const ensureGhost = async (modelId: string) => {
          if (ghost && ghostModelId === modelId) return ghost;
          const model = getPlaceable(modelId);
          if (!model) return null;
          const token = ++ghostToken;
          try {
            const template = await loadPlaceableTemplate(model);
            if (token !== ghostToken || settingsRef.current.selectedModelId !== model.id) return null;
            if (ghost) disposeGhostObject(ghost);
            ghost = makeGhost(template);
            ghost.name = "placement-ghost";
            ghost.userData.placementGhost = true;
            ghost.traverse((node) => {
              node.raycast = () => {};
            });
            ghostModelId = model.id;
            ghost.visible = false;
            scene.add(ghost);
            return ghost;
          } catch (err) {
            console.error(err);
            return null;
          }
        };

        const selectObject = (object: THREE.Object3D) => {
          selectedObject = object;
          if (!transform) return;
          transform.mode = "translate";
          transform.attach(object);
          setObjectEdit({ mode: "translate", id: object.uuid });
        };

        const deselectObject = () => {
          selectedObject = null;
          transform?.detach();
          setObjectEdit(null);
        };
        deselectRef.current = deselectObject;

        const pickScene = (event: PointerEvent) => {
          const rect = renderer!.domElement.getBoundingClientRect();
          pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
          pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointer, camera);
          const objectHits = raycaster.intersectObjects(placed, true);
          const terrainHits = raycaster.intersectObject(terrain);
          return {
            object: findPlaceableRoot(objectHits[0]?.object ?? null),
            objectDistance: objectHits[0]?.distance ?? Number.POSITIVE_INFINITY,
            terrain: terrainHits[0] ?? null,
            terrainDistance: terrainHits[0]?.distance ?? Number.POSITIVE_INFINITY,
          };
        };

        const placeInstance = (hit: THREE.Intersection) => {
          const model = getPlaceable(settingsRef.current.selectedModelId);
          if (!model || !hit.uv) return;
          const template = loadPlaceableTemplate(model);
          void template.then((source) => {
            if (!settingsRef.current.placeObjects || settingsRef.current.selectedModelId !== model.id) return;
            const instance = clonePlaceable(source);
            instance.userData.placementGhost = false;
            snapToTerrain(instance, hit);
            instance.rotation.y = Math.random() * Math.PI * 2;
            scene.add(instance);
            placed.push(instance);
          });
        };

        const applyPaint = (hit: THREE.Intersection) => {
          const current = settingsRef.current;
          if (!hit.uv) return;
          const radiusUv = current.brushDiameter / 2 / TERRAIN_SIZE;
          paintSplat(splat0, splat1, hit.uv.x, hit.uv.y, radiusUv, current.layer, 0.2 + current.intensity * 0.006);
          map0.needsUpdate = true;
          map1.needsUpdate = true;
        };

        const applyHeight = (hit: THREE.Intersection, dt: number) => {
          const current = settingsRef.current;
          if (!hit.uv) return;
          applySculpt(
            heights,
            hit.uv.x,
            hit.uv.y,
            current.brushDiameter / 2,
            current.intensity,
            current.hardness,
            current.sculptTool,
            dt,
            stroke,
          );
          writeHeightsToTexture(heights, heightPixels);
          heightMap.needsUpdate = true;
        };

        const placeBrush = (hit: THREE.Intersection | null) => {
          const current = settingsRef.current;
          if (!hit?.uv || !current.editTerrain || current.placeObjects) {
            brush.visible = false;
            return hit;
          }
          brush.visible = true;
          brushFill.material.color.set(current.tab === "water" ? 0x4ec4e0 : 0x5ce1ff);
          brush.position.set(hit.point.x, heightAtUv(heights, hit.uv.x, hit.uv.y) + 0.08, hit.point.z);
          brush.scale.setScalar(current.tab === "water" ? 3.2 : Math.max(current.brushDiameter, 0.8));
          return hit;
        };

        const applyWater = (hit: THREE.Intersection) => {
          if (!hit.uv) return;
          const existing = waterBodyAt(waterBodies, heights, hit.uv.x, hit.uv.y);
          if (existing) {
            scene.remove(existing.mesh);
            existing.dispose();
            waterBodies.splice(waterBodies.indexOf(existing), 1);
            return;
          }
          const basin = findBasin(heights, hit.uv.x, hit.uv.y);
          if (!basin) return;
          const type = WATER_TYPES[settingsRef.current.waterType] ?? WATER_TYPES[0];
          const body = createWaterBody(heightMap, type, basin.level, basin.mask);
          scene.add(body.mesh);
          waterBodies.push(body);
          capWaterBodies(waterBodies, scene);
        };

        const syncBrush = (event: PointerEvent) => placeBrush(hitTerrain(event));

        const beginStroke = (hit: THREE.Intersection) => {
          stroking = true;
          if (!hit.uv) return;
          lastUv = { x: hit.uv.x, y: hit.uv.y };
          stroke = {
            centerHeight: heightAtUv(heights, hit.uv.x, hit.uv.y),
            dirX: 0,
            dirZ: 0,
          };
        };

        const onPointerDown = (event: PointerEvent) => {
          if (event.button !== 0) return;
          lastPointer = event;
          if (event.target !== renderer!.domElement) return;
          if (transform?.dragging || transform?.axis) return;
          const current = settingsRef.current;
          const pick = pickScene(event);
          const hitObject = pick.object && pick.objectDistance <= pick.terrainDistance + 0.2;

          if (hitObject && pick.object) {
            event.preventDefault();
            if (pick.object !== selectedObject) selectObject(pick.object);
            return;
          }

          if (canPlace()) {
            event.preventDefault();
            if (selectedObject) deselectObject();
            if (pick.terrain) placeInstance(pick.terrain);
            return;
          }

          if (selectedObject) {
            event.preventDefault();
            deselectObject();
            return;
          }

          if (!current.editTerrain) return;
          event.preventDefault();
          if (!pick.terrain) return;
          if (canWater()) {
            applyWater(pick.terrain);
            placeBrush(pick.terrain);
            return;
          }
          renderer!.domElement.setPointerCapture(event.pointerId);
          beginStroke(pick.terrain);
          placeBrush(pick.terrain);
          if (canPaint()) applyPaint(pick.terrain);
          if (canSculpt()) applyHeight(pick.terrain, 0.05);
        };
        const overTerrainUi = (event: PointerEvent) => {
          const el = event.target as HTMLElement | null;
          return Boolean(
            el?.closest?.(
              "#terrain-tool-menu, #objects-tray, #object-radial-menu, [aria-label='Editar terreno'], [aria-label='Colocar objetos']",
            ),
          );
        };

        const onPointerMove = (event: PointerEvent) => {
          lastPointer = event;
          if (overTerrainUi(event) && !stroking) {
            brush.visible = false;
            if (ghost) ghost.visible = false;
            return;
          }
          const hit = syncBrush(event);
          if (canPlace() && !selectedObject) updateGhost(hit);
          if (!stroking || !hit?.uv) return;
          const worldX = (hit.uv.x - 0.5) * TERRAIN_SIZE;
          const worldZ = (0.5 - hit.uv.y) * TERRAIN_SIZE;
          const prevX = (lastUv.x - 0.5) * TERRAIN_SIZE;
          const prevZ = (0.5 - lastUv.y) * TERRAIN_SIZE;
          stroke.dirX = worldX - prevX;
          stroke.dirZ = worldZ - prevZ;
          lastUv = { x: hit.uv.x, y: hit.uv.y };
          if (canPaint()) applyPaint(hit);
        };
        const onPointerUp = (event: PointerEvent) => {
          stroking = false;
          if (renderer?.domElement.hasPointerCapture(event.pointerId)) {
            renderer.domElement.releasePointerCapture(event.pointerId);
          }
        };

        const onKeyDown = (event: KeyboardEvent) => {
          if (event.code !== "Escape" || !selectedObject) return;
          event.preventDefault();
          event.stopImmediatePropagation();
          deselectObject();
        };

        renderer.domElement.style.touchAction = "none";
        renderer.domElement.addEventListener("pointerdown", onPointerDown);
        window.addEventListener("pointermove", onPointerMove);
        window.addEventListener("pointerup", onPointerUp);
        window.addEventListener("keydown", onKeyDown, true);
        detachPointers = () => {
          renderer?.domElement.removeEventListener("pointerdown", onPointerDown);
          window.removeEventListener("pointermove", onPointerMove);
          window.removeEventListener("pointerup", onPointerUp);
          window.removeEventListener("keydown", onKeyDown, true);
        };

        onResize();
        resizeObserver.observe(mount);

        const timer = new THREE.Timer();
        renderer.setAnimationLoop(() => {
          timer.update();
          const dt = Math.min(timer.getDelta(), 0.05);
          fly?.update(dt);
          const current = settingsRef.current;
          renderer!.domElement.style.cursor =
            selectedObject || !(current.editTerrain || (current.placeObjects && current.selectedModelId))
              ? "default"
              : "none";
          if (stroking && lastPointer && canSculpt()) {
            const hit = hitTerrain(lastPointer);
            if (hit) {
              applyHeight(hit, dt);
              placeBrush(hit);
            }
          }
          if (selectedObject) {
            if (ghost) ghost.visible = false;
          } else if (!canPlace()) {
            if (ghost) clearGhost();
          } else if (lastPointer && current.selectedModelId && !overTerrainUi(lastPointer)) {
            const hit = hitTerrain(lastPointer);
            if (ghost && ghostModelId === current.selectedModelId) updateGhost(hit);
            else void ensureGhost(current.selectedModelId).then(() => {
              if (lastPointer && !overTerrainUi(lastPointer) && !selectedObject) updateGhost(hitTerrain(lastPointer));
            });
          } else if (ghost) {
            ghost.visible = false;
          }
          const menu = radialRef.current;
          if (menu && selectedObject) {
            worldBox.setFromObject(selectedObject);
            worldBox.getCenter(worldCenter);
            worldCenter.project(camera);
            const { clientWidth: width, clientHeight: height } = mount;
            const onScreen = worldCenter.z <= 1;
            menu.style.opacity = onScreen && objectEditRef.current && !transform?.dragging ? "1" : "0";
            if (onScreen) {
              menu.style.transform = `translate(${(worldCenter.x * 0.5 + 0.5) * width}px, ${(-worldCenter.y * 0.5 + 0.5) * height}px)`;
            }
          } else if (menu) {
            menu.style.opacity = "0";
          }
          renderer?.render(scene, camera);
        });
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "Failed to load terrain");
      }
    };

    init();

    return () => {
      disposed = true;
      resizeObserver.disconnect();
      detachPointers?.();
      fly?.dispose();
      transform?.dispose();
      transformRef.current = null;
      if (renderer) {
        renderer.setAnimationLoop(null);
        renderer.domElement.remove();
        renderer.dispose();
      }
      for (const body of waterBodies) body.dispose();
      waterBodies.length = 0;
      scene.traverse((node) => {
        const mesh = node as THREE.Mesh;
        mesh.geometry?.dispose();
        const material = mesh.material;
        if (Array.isArray(material)) material.forEach((item) => item.dispose());
        else material?.dispose();
      });
    };
  }, []);

  return (
    <div className="relative h-full min-h-0 w-full">
      <div ref={mountRef} className="h-full w-full" />
      <TerrainHud settings={settings} onChange={patch} />
      <ObjectsHud settings={settings} onChange={patch} />
      <ObjectRadialMenu
        open={Boolean(objectEdit)}
        mode={objectEdit?.mode ?? "translate"}
        objectId={objectEdit?.id ?? ""}
        menuRef={radialRef}
        onMode={(mode) => {
          if (!objectEdit) return;
          setObjectEdit({ ...objectEdit, mode });
        }}
        onClose={() => deselectRef.current()}
      />
      <div className="pointer-events-none absolute bottom-12 left-5 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
        <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
        Three.js · {error ? "error" : backend}
      </div>
    </div>
  );
}
