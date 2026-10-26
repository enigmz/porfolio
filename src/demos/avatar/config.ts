import type { ModelViewerSpec } from "@/demos/gltf/spec";
import { GLTF_FIT_SPAN, type GltfSettings } from "@/demos/gltf/config";

/**
 * WeHumans skinned avatar. Drop the .glb in `public/model/` if the filename changes.
 */
export const AVATAR_MODEL_FILE = "model.glb";

export const avatarModelHref = AVATAR_MODEL_FILE
  ? `/model/${encodeURIComponent(AVATAR_MODEL_FILE)}`
  : null;

export const INITIAL_AVATAR_SETTINGS: GltfSettings = {
  autoRotate: false,
  envIntensity: 1,
  exposure: 1,
  lightIntensity: 1.4,
  shadows: true,
};

export const avatarViewerSpec: ModelViewerSpec = {
  fileName: AVATAR_MODEL_FILE,
  href: avatarModelHref,
  fitSpan: GLTF_FIT_SPAN,
  enableClips: true,
  showProgress: true,
  softShadows: true,
  loadLabel: "Loading avatar…",
  panelTitle: "Avatar",
  waitingHint: "Set AVATAR_MODEL_FILE in src/demos/avatar/config.ts",
  waitingBody: "Place the WeHumans .glb in public/model and set AVATAR_MODEL_FILE.",
  initial: INITIAL_AVATAR_SETTINGS,
};
