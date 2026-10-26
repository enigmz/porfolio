import type { GltfSettings } from "@/demos/gltf/config";
import type { ModelViewerSpec } from "@/demos/gltf/spec";

export const RUINS_MODEL_FILE = "european_medieval_castle_3d_scan.glb";

export const ruinsModelHref = `/model/${encodeURIComponent(RUINS_MODEL_FILE)}`;

export const INITIAL_RUINS_SETTINGS: GltfSettings = {
  autoRotate: true,
  envIntensity: 1,
  exposure: 1.05,
  lightIntensity: 1.1,
  shadows: false,
};

export const ruinsViewerSpec: ModelViewerSpec = {
  fileName: RUINS_MODEL_FILE,
  href: ruinsModelHref,
  fitSpan: 6,
  enableClips: false,
  showProgress: true,
  hideFloor: true,
  siteFraming: true,
  loadLabel: "Loading castle scan…",
  panelTitle: "Site",
  waitingHint: "Place the castle .glb in public/model",
  waitingBody: "Drop european_medieval_castle_3d_scan.glb in public/model.",
  initial: INITIAL_RUINS_SETTINGS,
  site: {
    title: "European Medieval Castle",
    place: "Photogrammetry 3D scan",
    note: "A captured castle mesh with a single PBR albedo (~45 MB, 8 meshes). Orbit from above; lighting is mostly in the texture.",
  },
};
