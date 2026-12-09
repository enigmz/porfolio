import * as THREE from "three/webgpu";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { PLACEABLE_HEIGHT, PLACEABLE_MODELS, type PlaceableModel } from "./config";
const loader = new GLTFLoader();
const templates = new Map<string, THREE.Group>();

function enableShadows(root: THREE.Object3D, cast: boolean) {
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
  });
}

function prepareTemplate(scene: THREE.Object3D, targetHeight: number) {
  const wrapper = new THREE.Group();
  const inner = scene.clone(true);
  wrapper.add(inner);
  const box = new THREE.Box3().setFromObject(wrapper);
  const size = new THREE.Vector3();
  box.getSize(size);
  const scale = targetHeight / Math.max(size.y, 0.001);
  inner.scale.multiplyScalar(scale);
  box.setFromObject(wrapper);
  inner.position.y -= box.min.y;
  wrapper.updateMatrixWorld(true);
  enableShadows(wrapper, true);
  return wrapper;
}

export async function loadPlaceableTemplate(model: PlaceableModel) {
  const cached = templates.get(model.id);
  if (cached) return cached;
  const gltf = await loader.loadAsync(model.href);
  const template = prepareTemplate(gltf.scene, PLACEABLE_HEIGHT[model.category] ?? 4);
  templates.set(model.id, template);
  return template;
}

export function getPlaceable(id: string | null) {
  return PLACEABLE_MODELS.find((model) => model.id === id) ?? null;
}

export function clonePlaceable(template: THREE.Object3D) {
  const clone = template.clone(true);
  clone.userData.placeable = true;
  clone.userData.placementGhost = false;
  enableShadows(clone, true);
  return clone;
}

export function findPlaceableRoot(object: THREE.Object3D | null) {
  let current: THREE.Object3D | null = object;
  while (current) {
    if (current.userData.placeable) return current;
    current = current.parent;
  }
  return null;
}

export function makeGhost(template: THREE.Object3D) {
  const ghost = template.clone(true);
  ghost.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = false;
    const source = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const next = source.map((material) => {
      const cloned = material.clone();
      cloned.transparent = true;
      cloned.opacity = 0.55;
      cloned.depthWrite = false;
      return cloned;
    });
    mesh.material = Array.isArray(mesh.material) ? next : next[0];
  });
  ghost.renderOrder = 4;
  return ghost;
}
