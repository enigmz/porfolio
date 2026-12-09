export const TERRAIN_TEXTURE_DIR = "/planetCoaster/terrain";
export const PLACEABLE_MODELS_DIR = "/planetCoaster/models";
export const MENU_OPEN_SFX = "/planetCoaster/audio/effects/menu_abrir.wav";
export const MENU_CLOSE_SFX = "/planetCoaster/audio/effects/menu_cerrar.wav";
export const MENU_TAB_SFX = "/planetCoaster/audio/effects/menu_cambiar_pestana.wav";
export const MENU_OPTION_SFX = "/planetCoaster/audio/effects/menu_seleccionar_opcion.wav";
export const TERRAIN_SIZE = 192;
export const TERRAIN_SEGMENTS = 256;
export const TERRAIN_REPEAT = 72;
export const SPLAT_RESOLUTION = 1024;

export type TerrainLayer = {
  id: string;
  file: string;
  label: string;
  href: string;
};

export const TERRAIN_LAYERS: TerrainLayer[] = [
  { id: "grass", file: "01-grass.png", label: "Grass" },
  { id: "meadow", file: "02-meadow.png", label: "Meadow" },
  { id: "dry-grass", file: "03-dry-grass.png", label: "Dry grass" },
  { id: "sand", file: "04-sand.png", label: "Sand" },
  { id: "rock", file: "05-rock.png", label: "Rock" },
  { id: "limestone", file: "06-limestone.png", label: "Limestone" },
  { id: "forest", file: "07-forest.png", label: "Forest floor" },
  { id: "dirt", file: "08-dirt.png", label: "Dirt" },
].map((layer) => ({
  ...layer,
  href: `${TERRAIN_TEXTURE_DIR}/${encodeURIComponent(layer.file)}`,
}));

export const DEFAULT_TERRAIN_LAYER = 0;

export type TerrainTab = "sculpt" | "paint" | "water";

export const SCULPT_TOOLS = [
  { id: "raise", label: "Elevar" },
  { id: "sink", label: "Hundir" },
  { id: "smooth", label: "Suavizar" },
  { id: "plateau", label: "Meseta" },
  { id: "peak", label: "Pico" },
  { id: "erode", label: "Erosión" },
  { id: "ridge", label: "Cresta" },
  { id: "noise", label: "Ruido" },
] as const;

export type SculptToolId = (typeof SCULPT_TOOLS)[number]["id"];

export const WATER_TYPES = [
  { id: "clear", label: "Clara", color: 0x2a9b8f, shallow: 0x5fb89a, highlight: 0xc9e7ea, opacity: 0.78, roughness: 0.2, wave: 0.16 },
  { id: "tropical", label: "Tropical", color: 0x1aa392, shallow: 0x6ed0b4, highlight: 0xd4f4ee, opacity: 0.8, roughness: 0.18, wave: 0.18 },
  { id: "deep", label: "Profunda", color: 0x156a78, shallow: 0x3e8f8a, highlight: 0xb9d8e4, opacity: 0.84, roughness: 0.16, wave: 0.14 },
  { id: "swamp", label: "Pantano", color: 0x4a6b32, shallow: 0x7a8f4e, highlight: 0xc5c9a4, opacity: 0.86, roughness: 0.36, wave: 0.1 },
] as const;

export type WaterTypeId = (typeof WATER_TYPES)[number]["id"];

export type PlaceableModel = {
  id: string;
  file: string;
  category: string;
  categoryLabel: string;
  label: string;
  href: string;
};

const CATEGORY_LABELS: Record<string, string> = {
  trees: "Árboles",
  stones: "Rocas",
};

export const PLACEABLE_HEIGHT: Record<string, number> = {
  trees: 7,
  stones: 1.6,
};

function prettyModelLabel(file: string) {
  return file
    .replace(/\.glb$/i, "")
    .replace(/_lowpoly$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase())
    .trim();
}

export const PLACEABLE_MODELS: PlaceableModel[] = [
  { file: "tree_low_poly_lowpoly.glb", category: "trees" },
  { file: "stone_02.glb", category: "stones" },
].map((item) => ({
  ...item,
  id: `${item.category}-${item.file.replace(/\.glb$/i, "")}`,
  categoryLabel: CATEGORY_LABELS[item.category] ?? item.category,
  label: prettyModelLabel(item.file),
  href: `${PLACEABLE_MODELS_DIR}/${item.category}/${encodeURIComponent(item.file)}`,
}));

export type PlanetCoasterSettings = {
  editTerrain: boolean;
  tab: TerrainTab;
  layer: number;
  brushDiameter: number;
  intensity: number;
  hardness: number;
  lockDecor: boolean;
  lockSurface: boolean;
  sculptTool: SculptToolId;
  waterType: number;
  placeObjects: boolean;
  selectedModelId: string | null;
};

export const INITIAL_PLANET_COASTER_SETTINGS: PlanetCoasterSettings = {
  editTerrain: false,
  tab: "sculpt",
  layer: DEFAULT_TERRAIN_LAYER,
  brushDiameter: 8,
  intensity: 100,
  hardness: 0,
  lockDecor: false,
  lockSurface: true,
  sculptTool: "raise",
  waterType: 0,
  placeObjects: false,
  selectedModelId: null,
};
