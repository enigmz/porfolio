/**
 * Drop the .glb in `public/model/` and set the filename here.
 * Next.js serves it at `/model/<file>`.
 */
export const GLTF_MODEL_FILE = "oveja.glb";

export const gltfModelHref = GLTF_MODEL_FILE
  ? `/model/${encodeURIComponent(GLTF_MODEL_FILE)}`
  : null;

/** Longest axis of the fitted model, in scene units. */
export const GLTF_FIT_SPAN = 2.4;

export type GltfSettings = {
  autoRotate: boolean;
  envIntensity: number;
  exposure: number;
  lightIntensity: number;
  shadows: boolean;
};

export const INITIAL_GLTF_SETTINGS: GltfSettings = {
  autoRotate: true,
  envIntensity: 1,
  exposure: 1,
  lightIntensity: 1.4,
  shadows: true,
};
