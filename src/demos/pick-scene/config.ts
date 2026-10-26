export type PickPartKind = "sphere" | "box" | "cylinder" | "torus";

export type PickPart = {
  id: string;
  label: string;
  color: number;
  kind: PickPartKind;
  position: [number, number, number];
  rotation?: [number, number, number];
  scale: [number, number, number];
};

export const PICK_PARTS: PickPart[] = [
  {
    id: "core",
    label: "Core",
    color: 0x6366f1,
    kind: "sphere",
    position: [0, 0.45, 0],
    scale: [0.72, 0.72, 0.72],
  },
  {
    id: "ring",
    label: "Ring",
    color: 0x22d3ee,
    kind: "torus",
    position: [0, 0.45, 0],
    rotation: [Math.PI / 2, 0, 0],
    scale: [0.95, 0.95, 0.95],
  },
  {
    id: "cap",
    label: "Cap",
    color: 0xf59e0b,
    kind: "box",
    position: [0, 1.12, 0],
    scale: [0.62, 0.16, 0.62],
  },
  {
    id: "port-a",
    label: "Port A",
    color: 0xf43f5e,
    kind: "cylinder",
    position: [1.05, 0.45, 0],
    rotation: [0, 0, Math.PI / 2],
    scale: [0.2, 0.28, 0.2],
  },
  {
    id: "port-b",
    label: "Port B",
    color: 0x34d399,
    kind: "cylinder",
    position: [-1.05, 0.45, 0],
    rotation: [0, 0, Math.PI / 2],
    scale: [0.2, 0.28, 0.2],
  },
  {
    id: "keel",
    label: "Keel",
    color: 0xa78bfa,
    kind: "box",
    position: [0, -0.12, 0],
    scale: [1.35, 0.18, 0.5],
  },
];

export type PickSettings = {
  explode: number;
  autoRotate: boolean;
};

export const INITIAL_PICK_SETTINGS: PickSettings = {
  explode: 0,
  autoRotate: true,
};
