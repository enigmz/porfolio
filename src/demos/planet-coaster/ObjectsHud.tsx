"use client";

import { useEffect, useRef } from "react";
import {
  MENU_CLOSE_SFX,
  MENU_OPEN_SFX,
  MENU_OPTION_SFX,
  PLACEABLE_MODELS,
  type PlanetCoasterSettings,
} from "./config";

function playSfx(audio: HTMLAudioElement | null) {
  if (!audio) return;
  audio.currentTime = 0;
  void audio.play().catch(() => {});
}

function CubeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-6 w-6 fill-none stroke-current">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M12 3 20 7.5v9L12 21 4 16.5v-9L12 3Z" />
      <path strokeLinecap="round" strokeWidth="1.8" d="M12 21V12M20 7.5 12 12 4 7.5" />
    </svg>
  );
}

function TreeGlyph() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-10 w-10 fill-none stroke-current">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" d="M12 21v-6M8 21h8" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" d="M12 4 6.5 13h11L12 4Z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" d="M12 8 7.5 16h9L12 8Z" />
    </svg>
  );
}

function StoneGlyph() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-10 w-10 fill-none stroke-current">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
        d="M5 16.5 8 9.5l4-3 5 2.5 3 5.5-3 3.5H8.5L5 16.5Z"
      />
    </svg>
  );
}

function ModelGlyph({ category }: { category: string }) {
  if (category === "stones") return <StoneGlyph />;
  return <TreeGlyph />;
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5 fill-none stroke-current">
      <path strokeLinecap="round" strokeWidth="2" d="M7 7l10 10M17 7 7 17" />
    </svg>
  );
}

export default function ObjectsHud({
  settings,
  onChange,
}: {
  settings: PlanetCoasterSettings;
  onChange: (patch: Partial<PlanetCoasterSettings>) => void;
}) {
  const openSfx = useRef<HTMLAudioElement | null>(null);
  const closeSfx = useRef<HTMLAudioElement | null>(null);
  const optionSfx = useRef<HTMLAudioElement | null>(null);
  const settingsRef = useRef(settings);
  const onChangeRef = useRef(onChange);
  settingsRef.current = settings;
  onChangeRef.current = onChange;

  useEffect(() => {
    const open = new Audio(MENU_OPEN_SFX);
    const close = new Audio(MENU_CLOSE_SFX);
    const option = new Audio(MENU_OPTION_SFX);
    for (const clip of [open, close, option]) clip.preload = "auto";
    openSfx.current = open;
    closeSfx.current = close;
    optionSfx.current = option;
    return () => {
      open.pause();
      close.pause();
      option.pause();
      openSfx.current = null;
      closeSfx.current = null;
      optionSfx.current = null;
    };
  }, []);

  const closeTray = () => {
    if (!settingsRef.current.placeObjects) return;
    playSfx(closeSfx.current);
    onChangeRef.current({ placeObjects: false, selectedModelId: null });
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Escape" || !settingsRef.current.placeObjects) return;
      event.preventDefault();
      closeTray();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const toggleTray = () => {
    const next = !settings.placeObjects;
    playSfx(next ? openSfx.current : closeSfx.current);
    onChange({
      placeObjects: next,
      editTerrain: false,
      selectedModelId: next ? settings.selectedModelId : null,
    });
  };

  const selectModel = (id: string) => {
    playSfx(optionSfx.current);
    onChange({ selectedModelId: settings.selectedModelId === id ? null : id });
  };

  return (
    <>
      <button
        type="button"
        aria-pressed={settings.placeObjects}
        aria-expanded={settings.placeObjects}
        aria-controls="objects-tray"
        aria-label="Colocar objetos"
        onClick={toggleTray}
        className={`pointer-events-auto absolute left-1/2 z-40 flex h-14 w-14 -translate-x-1/2 items-center justify-center rounded-full border backdrop-blur transition ${
          settings.placeObjects ? "bottom-[12.25rem]" : "bottom-5"
        } ${
          settings.placeObjects
            ? "border-white bg-[#2f9adf] text-white"
            : "border-white/15 bg-black/45 text-white/80 hover:border-white/35"
        }`}
      >
        <CubeIcon />
      </button>

      <div
        id="objects-tray"
        className={`pointer-events-auto absolute inset-x-0 bottom-0 z-30 overflow-hidden bg-[#d9eef8] text-[#163f5c] shadow-[0_-16px_40px_rgba(8,40,70,0.28)] transition duration-300 ${
          settings.placeObjects ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-full opacity-0"
        }`}
      >
        <header className="flex items-center gap-2 bg-[#3aa4e3] px-4 py-2 text-white">
          <CubeIcon />
          <h2 className="flex-1 text-[15px] font-semibold">Objetos</h2>
          <button
            type="button"
            aria-label="Cerrar objetos"
            onClick={closeTray}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-white/20 hover:bg-white/30"
          >
            <CloseIcon />
          </button>
        </header>
        <div className="px-4 py-3">
          <div className="flex gap-2 overflow-x-auto pb-1" role="listbox" aria-label="Modelos 3D">
            {PLACEABLE_MODELS.map((model) => {
              const active = model.id === settings.selectedModelId;
              return (
                <button
                  key={model.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  title={`${model.categoryLabel}: ${model.label}`}
                  onClick={() => selectModel(model.id)}
                  className={`flex h-[5.5rem] w-[5.5rem] shrink-0 flex-col items-center justify-center gap-1 rounded-lg border-2 bg-white ${
                    model.category === "stones" ? "text-[#6b7280]" : "text-[#2f7a4a]"
                  } ${active ? "border-white ring-2 ring-[#2f9adf]" : "border-transparent hover:border-white/80"}`}
                >
                  <ModelGlyph category={model.category} />
                  <span className="max-w-[5rem] truncate px-1 text-[11px] text-[#1f5f86]">{model.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}
