export function libraryScene(id: string) {
  return `scene-${id}`;
}

export function demoScene(libraryId: string, slug: string) {
  const scenes: Record<string, string> = {
    "baelo-claudia": "scene-castle",
    "bloom-nodes": "scene-bloom",
    "glow-layer": "scene-bloom",
    "material-lab": "scene-lab",
    "avatar-viewer": "scene-avatar",
    "metal-torus": "scene-metal",
    bedroom: "scene-bedroom",
    "planet-coaster": "scene-coaster",
    "multiscale-water": "scene-water",
  };
  return scenes[slug] ?? libraryScene(libraryId);
}
