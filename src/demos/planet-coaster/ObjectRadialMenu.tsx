"use client";

import { type ReactNode, type RefObject } from "react";
import { MENU_OPTION_SFX } from "./config";

export type ObjectEditMode = "translate" | "rotate" | "scale";

function playSfx() {
  const audio = new Audio(MENU_OPTION_SFX);
  void audio.play().catch(() => {});
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5 fill-none stroke-current">
      {children}
    </svg>
  );
}

function MoveIcon() {
  return (
    <Icon>
      <path strokeLinecap="round" strokeWidth="1.8" d="M12 4v16M4 12h16" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="m8 8-4 4 4 4M16 8l4 4-4 4M8 8l4-4 4 4M8 16l4 4 4-4" />
    </Icon>
  );
}

function RotateIcon() {
  return (
    <Icon>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M20 12a8 8 0 1 1-2.2-5.5" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M20 5v5h-5" />
    </Icon>
  );
}

function ScaleIcon() {
  return (
    <Icon>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M7 17 17 7M8 7h9v9" />
    </Icon>
  );
}

function CloseIcon() {
  return (
    <Icon>
      <path strokeLinecap="round" strokeWidth="2" d="m7 7 10 10M17 7 7 17" />
    </Icon>
  );
}

const RING = 54;
const ACTIONS: { id: ObjectEditMode | "close"; label: string; dx: number; dy: number; icon: ReactNode }[] = [
  { id: "translate", label: "Mover", dx: 0, dy: -RING, icon: <MoveIcon /> },
  { id: "rotate", label: "Rotar", dx: RING, dy: 0, icon: <RotateIcon /> },
  { id: "scale", label: "Escalar", dx: 0, dy: RING, icon: <ScaleIcon /> },
  { id: "close", label: "Cerrar", dx: -RING, dy: 0, icon: <CloseIcon /> },
];

export default function ObjectRadialMenu({
  open,
  mode,
  objectId,
  menuRef,
  onMode,
  onClose,
}: {
  open: boolean;
  mode: ObjectEditMode;
  objectId: string;
  menuRef: RefObject<HTMLDivElement | null>;
  onMode: (mode: ObjectEditMode) => void;
  onClose: () => void;
}) {
  return (
    <div
      ref={menuRef}
      id="object-radial-menu"
      className={`pointer-events-none absolute left-0 top-0 z-40 ${open ? "opacity-100" : "opacity-0"}`}
    >
      {open ? (
        <div key={objectId} className="relative h-0 w-0 origin-center">
          <span className="absolute left-0 top-0 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/80 shadow" />
          {ACTIONS.map((action) => {
            const active = action.id === mode;
            return (
              <button
                key={action.id}
                type="button"
                title={action.label}
                aria-label={action.label}
                onClick={() => {
                  playSfx();
                  if (action.id === "close") onClose();
                  else onMode(action.id);
                }}
                className={`pointer-events-auto absolute left-0 top-0 flex h-11 w-11 items-center justify-center rounded-full border shadow-lg backdrop-blur transition ${
                  action.id === "close"
                    ? "border-white/30 bg-[#c44747] text-white hover:bg-[#d25656]"
                    : active
                      ? "border-white bg-[#2f9adf] text-white"
                      : "border-white/40 bg-[#d9eef8] text-[#1f5f86] hover:border-white"
                }`}
                style={{ transform: `translate(-50%, -50%) translate(${action.dx}px, ${action.dy}px)` }}
              >
                {action.icon}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
