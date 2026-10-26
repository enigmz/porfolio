import {
  GLTF_FIT_SPAN,
  GLTF_MODEL_FILE,
  INITIAL_GLTF_SETTINGS,
  gltfModelHref,
  type GltfSettings,
} from "./config";

export type ModelSiteInfo = {
  title: string;
  place: string;
  coordinates?: string;
  note: string;
  mapHref?: string;
};

export type ModelViewerSpec = {
  fileName: string;
  href: string | null;
  fitSpan: number;
  enableClips: boolean;
  showProgress: boolean;
  /** Softer PCF shadows; used by the Three.js avatar demo. */
  softShadows?: boolean;
  /** Skip the studio disc — photogrammetry sites already include terrain. */
  hideFloor?: boolean;
  /** Higher, more oblique framing for a real location instead of a studio object. */
  siteFraming?: boolean;
  loadLabel?: string;
  site?: ModelSiteInfo;
  panelTitle: string;
  waitingHint: string;
  waitingBody: string;
  initial: GltfSettings;
};

export const gltfViewerSpec: ModelViewerSpec = {
  fileName: GLTF_MODEL_FILE,
  href: gltfModelHref,
  fitSpan: GLTF_FIT_SPAN,
  enableClips: false,
  showProgress: false,
  panelTitle: "Viewer",
  waitingHint: "Set GLTF_MODEL_FILE in src/demos/gltf/config.ts",
  waitingBody:
    "Place a .glb in public/model and set GLTF_MODEL_FILE when you have the simpler model.",
  initial: INITIAL_GLTF_SETTINGS,
};
