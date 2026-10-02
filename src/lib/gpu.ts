/**
 * Small helpers to detect the graphics backend available in the browser.
 * Used to decide (and display) whether a demo runs on WebGPU or WebGL.
 */

export type GraphicsBackend = "WebGPU" | "WebGL2" | "WebGL" | "None";

/**
 * Minimal shape of the WebGPU entry point. We avoid pulling in `@webgpu/types`
 * globally and only describe what we actually call here.
 */
type NavigatorGPU = {
  gpu?: {
    requestAdapter: () => Promise<unknown | null>;
  };
};

/** True when the browser exposes the WebGPU API and an adapter can be requested. */
export async function isWebGPUAvailable(): Promise<boolean> {
  if (typeof navigator === "undefined") return false;

  const gpu = (navigator as Navigator & NavigatorGPU).gpu;
  if (!gpu) return false;

  try {
    const adapter = await gpu.requestAdapter();
    return adapter !== null;
  } catch {
    return false;
  }
}

/** Best WebGL backend the browser supports, without creating a persistent context. */
export function detectWebGLSupport(): "WebGL2" | "WebGL" | "None" {
  if (typeof document === "undefined") return "None";

  const canvas = document.createElement("canvas");
  if (canvas.getContext("webgl2")) return "WebGL2";
  if (canvas.getContext("webgl")) return "WebGL";
  return "None";
}

/** Resolves the best backend available, preferring WebGPU. */
export async function detectBestBackend(): Promise<GraphicsBackend> {
  if (await isWebGPUAvailable()) return "WebGPU";
  return detectWebGLSupport();
}
