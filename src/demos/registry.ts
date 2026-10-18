/**
 * Central, server-safe registry of libraries and their demos.
 *
 * This file holds *metadata only* (no component imports) so it can be used
 * from Server Components (index pages, generateStaticParams, generateMetadata)
 * as well as from the client loaders. To add a new demo:
 *   1. add an entry to the relevant library's `demos` array here, and
 *   2. register its scene component in that library's `loader.tsx`.
 */

export type LibraryId = "three" | "babylon" | "playcanvas" | "d3";

export type DemoMeta = {
  slug: string;
  title: string;
  description: string;
  tags: string[];
};

export type LibraryMeta = {
  id: LibraryId;
  name: string;
  tagline: string;
  docsHref: string;
  docsLabel: string;
  /** Tailwind gradient classes used for cards. */
  accent: string;
  /** Tailwind background color for the status dot. */
  dot: string;
  demos: DemoMeta[];
};

export const libraries: Record<LibraryId, LibraryMeta> = {
  three: {
    id: "three",
    name: "Three.js",
    tagline: "WebGPURenderer with automatic WebGL2 fallback",
    docsHref: "https://threejs.org/docs/",
    docsLabel: "Three.js docs",
    accent: "from-indigo-500/20 to-cyan-500/10",
    dot: "bg-emerald-400",
    demos: [
      {
        slug: "metal-torus",
        title: "Metallic Torus Knot",
        description:
          "A physically-based metallic torus knot with key and rim lighting. Orbit with the mouse.",
        tags: ["PBR", "lighting", "orbit controls"],
      },
      {
        slug: "wave-field",
        title: "Instanced Wave Field",
        description:
          "A grid of GPU-instanced cubes animated by a travelling sine wave to showcase instancing.",
        tags: ["instancing", "animation"],
      },
    ],
  },
  babylon: {
    id: "babylon",
    name: "Babylon.js",
    tagline: "WebGPUEngine with automatic WebGL2 fallback",
    docsHref: "https://doc.babylonjs.com/",
    docsLabel: "Babylon.js docs",
    accent: "from-amber-500/20 to-rose-500/10",
    dot: "bg-amber-400",
    demos: [
      {
        slug: "metal-torus",
        title: "Metallic Torus Knot",
        description:
          "A PBR metallic torus knot lit with a hemispheric and point light. Orbit with the mouse.",
        tags: ["PBR", "lighting", "ArcRotateCamera"],
      },
      {
        slug: "wave-field",
        title: "Instanced Wave Field",
        description:
          "A grid of hardware-instanced cubes animated by a travelling sine wave.",
        tags: ["instancing", "animation"],
      },
    ],
  },
  playcanvas: {
    id: "playcanvas",
    name: "PlayCanvas",
    tagline: "WebGPU graphics device with automatic WebGL2 fallback",
    docsHref: "https://developer.playcanvas.com/",
    docsLabel: "PlayCanvas docs",
    accent: "from-fuchsia-500/20 to-purple-500/10",
    dot: "bg-fuchsia-400",
    demos: [
      {
        slug: "metal-torus",
        title: "Metallic Torus Knot",
        description:
          "A metallic torus knot with a custom orbit controller (drag to rotate, wheel to zoom).",
        tags: ["PBR", "lighting", "orbit controls"],
      },
      {
        slug: "wave-field",
        title: "Wave Field",
        description:
          "A grid of cubes animated by a travelling sine wave, orbitable with the mouse.",
        tags: ["entities", "animation"],
      },
    ],
  },
  d3: {
    id: "d3",
    name: "D3.js",
    tagline: "Data-driven SVG visualizations",
    docsHref: "https://d3js.org/",
    docsLabel: "D3 docs",
    accent: "from-orange-500/20 to-amber-500/10",
    dot: "bg-orange-400",
    demos: [
      {
        slug: "force-graph",
        title: "Force-Directed Graph",
        description:
          "An interactive network laid out by a physics simulation. Drag the nodes around.",
        tags: ["d3-force", "SVG", "interactive"],
      },
      {
        slug: "streaming-lines",
        title: "Streaming Line Chart",
        description:
          "A live multi-series line chart driven by random-walk data, with animated axes.",
        tags: ["scales", "transitions", "real-time"],
      },
    ],
  },
};

export const libraryList: LibraryMeta[] = Object.values(libraries);

export function getLibrary(id: string): LibraryMeta | undefined {
  return (libraries as Record<string, LibraryMeta>)[id];
}

export function getDemo(libraryId: string, slug: string): DemoMeta | undefined {
  return getLibrary(libraryId)?.demos.find((demo) => demo.slug === slug);
}
