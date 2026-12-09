"use client";

import { useEffect, useRef, type ReactNode } from "react";
import {
  MENU_CLOSE_SFX,
  MENU_OPEN_SFX,
  MENU_OPTION_SFX,
  MENU_TAB_SFX,
  SCULPT_TOOLS,
  TERRAIN_LAYERS,
  WATER_TYPES,
  type PlanetCoasterSettings,
  type SculptToolId,
  type TerrainTab,
} from "./config";

function playSfx(audio: HTMLAudioElement | null) {
  if (!audio) return;
  audio.currentTime = 0;
  void audio.play().catch(() => {});
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5 fill-none stroke-current">
      {children}
    </svg>
  );
}

function MountainIcon() {
  return (
    <Icon>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M3 19h18L14.8 8.6a1.3 1.3 0 0 0-2.3 0L10 13l-1.5-2a1.2 1.2 0 0 0-2 .1L3 19Z" />
    </Icon>
  );
}

function BrushIcon() {
  return (
    <Icon>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M14.5 4.5 19 9l-8.2 8.2H6.3v-4.5L14.5 4.5Z" />
      <path strokeLinecap="round" strokeWidth="1.8" d="M6.3 17.2c-1.6.8-2.6 2.2-2.6 3.3" />
    </Icon>
  );
}

function DropIcon() {
  return (
    <Icon>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M12 3s6 6.2 6 10.2A6 6 0 1 1 6 13.2C6 9.2 12 3 12 3Z" />
    </Icon>
  );
}

function CloseIcon() {
  return (
    <Icon>
      <path strokeLinecap="round" strokeWidth="2" d="M7 7l10 10M17 7 7 17" />
    </Icon>
  );
}

function SculptGlyph({ id }: { id: SculptToolId }) {
  const common = { strokeLinecap: "round" as const, strokeLinejoin: "round" as const, strokeWidth: 1.8 };
  if (id === "raise") {
    return (
      <Icon>
        <path {...common} d="M5 18h14L12 6 5 18Z" />
      </Icon>
    );
  }
  if (id === "sink") {
    return (
      <Icon>
        <path {...common} d="M12 5v12M7 12l5 5 5-5" />
      </Icon>
    );
  }
  if (id === "smooth") {
    return (
      <Icon>
        <path {...common} d="M6 8v8M18 8v8M6 12h12" />
      </Icon>
    );
  }
  if (id === "plateau") {
    return (
      <Icon>
        <path {...common} d="M5 18h14M7 18V10h10v8M9 10V7h6v3" />
      </Icon>
    );
  }
  if (id === "peak") {
    return (
      <Icon>
        <path {...common} d="M4 18h16L14 9l-2 3-2-4L4 18Z" />
      </Icon>
    );
  }
  if (id === "erode") {
    return (
      <Icon>
        <path {...common} d="M5 17c2-4 4-6 7-6s5 2 7 6M8 10c.8-2 2-3 4-3s3.2 1 4 3" />
      </Icon>
    );
  }
  if (id === "ridge") {
    return (
      <Icon>
        <path {...common} d="M4 18 9 8l3 5 3-7 5 12" />
      </Icon>
    );
  }
  return (
    <Icon>
      <path {...common} d="M7 15c1-3 3-5 5-5s4 2 5 5M9 10c.6-2 1.6-3 3-3s2.4 1 3 3" />
    </Icon>
  );
}

function SliderRow({
  label,
  value,
  display,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-[13px] text-[#1f5f86]">
        {label}
        <span className="font-medium">{display}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-1 h-1.5 w-full accent-[#2f9adf]"
      />
    </label>
  );
}

function ToggleRow({
  label,
  on,
  onChange,
}: {
  label: string;
  on: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between text-[13px] text-[#1f5f86]">
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={() => onChange(!on)}
        className="flex items-center gap-2"
      >
        <span className="font-medium">{on ? "Sí" : "No"}</span>
        <span className={`relative h-5 w-9 rounded-full transition ${on ? "bg-[#2f9adf]" : "bg-[#9db8c9]"}`}>
          <span
            className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${on ? "left-4" : "left-0.5"}`}
          />
        </span>
      </button>
    </div>
  );
}

export default function TerrainHud({
  settings,
  onChange,
}: {
  settings: PlanetCoasterSettings;
  onChange: (patch: Partial<PlanetCoasterSettings>) => void;
}) {
  const openSfx = useRef<HTMLAudioElement | null>(null);
  const closeSfx = useRef<HTMLAudioElement | null>(null);
  const tabSfx = useRef<HTMLAudioElement | null>(null);
  const optionSfx = useRef<HTMLAudioElement | null>(null);
  const settingsRef = useRef(settings);
  const onChangeRef = useRef(onChange);
  settingsRef.current = settings;
  onChangeRef.current = onChange;

  useEffect(() => {
    const open = new Audio(MENU_OPEN_SFX);
    const close = new Audio(MENU_CLOSE_SFX);
    const tab = new Audio(MENU_TAB_SFX);
    const option = new Audio(MENU_OPTION_SFX);
    const clips = [open, close, tab, option];
    for (const clip of clips) clip.preload = "auto";
    openSfx.current = open;
    closeSfx.current = close;
    tabSfx.current = tab;
    optionSfx.current = option;
    return () => {
      for (const clip of clips) clip.pause();
      openSfx.current = null;
      closeSfx.current = null;
      tabSfx.current = null;
      optionSfx.current = null;
    };
  }, []);

  const closeMenu = () => {
    if (!settingsRef.current.editTerrain) return;
    playSfx(closeSfx.current);
    onChangeRef.current({ editTerrain: false });
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Escape" || !settingsRef.current.editTerrain) return;
      event.preventDefault();
      closeMenu();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const toggleTerrainMenu = () => {
    const next = !settings.editTerrain;
    playSfx(next ? openSfx.current : closeSfx.current);
    onChange({
      editTerrain: next,
      placeObjects: false,
      selectedModelId: next ? null : settings.selectedModelId,
    });
  };

  const selectTab = (tab: TerrainTab) => {
    if (settings.tab === tab) return;
    playSfx(tabSfx.current);
    onChange({ tab });
  };

  const selectOption = (patch: Partial<PlanetCoasterSettings>) => {
    playSfx(optionSfx.current);
    onChange(patch);
  };

  const tabs: { id: TerrainTab; label: string; icon: ReactNode }[] = [
    { id: "sculpt", label: "Modelar", icon: <MountainIcon /> },
    { id: "paint", label: "Pintar", icon: <BrushIcon /> },
    { id: "water", label: "Agua", icon: <DropIcon /> },
  ];

  const selectedSculpt = SCULPT_TOOLS.find((tool) => tool.id === settings.sculptTool);
  const selectedPaint = TERRAIN_LAYERS[settings.layer];
  const selectedWater = WATER_TYPES[settings.waterType];

  return (
    <>
      <button
        type="button"
        aria-pressed={settings.editTerrain}
        aria-expanded={settings.editTerrain}
        aria-controls="terrain-tool-menu"
        aria-label="Editar terreno"
        onClick={toggleTerrainMenu}
        className={`pointer-events-auto absolute left-5 top-20 z-30 flex h-14 w-14 items-center justify-center rounded-full border backdrop-blur transition ${
          settings.editTerrain
            ? "border-white bg-[#2f9adf] text-white"
            : "border-white/15 bg-black/45 text-white/80 hover:border-white/35"
        }`}
      >
        <MountainIcon />
      </button>

      <div
        id="terrain-tool-menu"
        className={`pointer-events-auto absolute right-5 top-20 z-30 w-[20.5rem] overflow-hidden rounded-2xl bg-[#d9eef8] text-[#163f5c] shadow-[0_18px_40px_rgba(8,40,70,0.28)] transition duration-300 ${
          settings.editTerrain ? "translate-x-0 opacity-100" : "pointer-events-none translate-x-3 opacity-0"
        }`}
      >
        <header className="flex items-center gap-2 bg-[#3aa4e3] px-3 py-2 text-white">
          <MountainIcon />
          <h2 className="flex-1 text-[15px] font-semibold">Terreno</h2>
          <button
            type="button"
            aria-label="Cerrar terreno"
            onClick={closeMenu}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-white/20 hover:bg-white/30"
          >
            <CloseIcon />
          </button>
        </header>

        <div className="flex bg-[#3aa4e3] px-2" role="tablist" aria-label="Herramientas de terreno">
          {tabs.map((tab) => {
            const active = settings.tab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={tab.label}
                onClick={() => selectTab(tab.id)}
                className={`flex h-11 flex-1 items-center justify-center rounded-t-lg ${
                  active ? "bg-[#d9eef8] text-[#1f5f86]" : "text-white/85 hover:bg-white/10"
                }`}
              >
                {tab.icon}
              </button>
            );
          })}
        </div>

        <div className="space-y-3 px-3 pb-3 pt-3">
          {settings.tab === "sculpt" ? (
            <>
              <p className="text-center text-sm font-medium text-[#1f5f86]">{selectedSculpt?.label}</p>
              <div className="grid grid-cols-4 gap-2">
                {SCULPT_TOOLS.map((tool) => {
                  const active = tool.id === settings.sculptTool;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      title={tool.label}
                      onClick={() => {
                        if (tool.id === settings.sculptTool) return;
                        selectOption({ sculptTool: tool.id });
                      }}
                      className={`flex h-12 w-12 items-center justify-center justify-self-center rounded-full ${
                        active ? "bg-[#2f9adf] text-white" : "bg-white text-[#2f9adf] hover:bg-white/80"
                      }`}
                    >
                      <SculptGlyph id={tool.id} />
                    </button>
                  );
                })}
              </div>
              <SliderRow
                label="Intensidad"
                value={settings.intensity}
                display={`${Math.round(settings.intensity)} %`}
                min={0}
                max={100}
                step={1}
                onChange={(intensity) => onChange({ intensity })}
              />
              <SliderRow
                label="Tamaño"
                value={settings.brushDiameter}
                display={`${settings.brushDiameter.toFixed(0)} m`}
                min={1}
                max={16}
                step={0.5}
                onChange={(brushDiameter) => onChange({ brushDiameter })}
              />
              <SliderRow
                label="Dureza"
                value={settings.hardness}
                display={`${Math.round(settings.hardness)} %`}
                min={0}
                max={100}
                step={1}
                onChange={(hardness) => onChange({ hardness })}
              />
              <ToggleRow
                label="Bloquear decoración"
                on={settings.lockDecor}
                onChange={(lockDecor) => selectOption({ lockDecor })}
              />
              <ToggleRow
                label="Bloquear superficie"
                on={settings.lockSurface}
                onChange={(lockSurface) => selectOption({ lockSurface })}
              />
            </>
          ) : null}

          {settings.tab === "paint" ? (
            <>
              <p className="text-center text-sm font-medium text-[#1f5f86]">{selectedPaint?.label}</p>
              <div className="grid grid-cols-4 gap-2" role="listbox" aria-label="Texturas de terreno">
                {TERRAIN_LAYERS.map((layer, index) => {
                  const active = index === settings.layer;
                  return (
                    <button
                      key={layer.id}
                      type="button"
                      role="option"
                      aria-selected={active}
                      title={layer.label}
                      onClick={() => {
                        if (index === settings.layer) return;
                        selectOption({ layer: index });
                      }}
                      className={`relative aspect-square overflow-hidden rounded-lg border-2 ${
                        active ? "border-white" : "border-transparent hover:border-white/70"
                      }`}
                    >
                      <img src={layer.href} alt="" className="h-full w-full object-cover" />
                      <span className="sr-only">{layer.label}</span>
                    </button>
                  );
                })}
              </div>
              <SliderRow
                label="Intensidad"
                value={settings.intensity}
                display={`${Math.round(settings.intensity)} %`}
                min={0}
                max={100}
                step={1}
                onChange={(intensity) => onChange({ intensity })}
              />
              <SliderRow
                label="Tamaño"
                value={settings.brushDiameter}
                display={`${settings.brushDiameter.toFixed(0)} m`}
                min={1}
                max={16}
                step={0.5}
                onChange={(brushDiameter) => onChange({ brushDiameter })}
              />
            </>
          ) : null}

          {settings.tab === "water" ? (
            <>
              <p className="text-center text-sm font-medium text-[#1f5f86]">{selectedWater?.label ?? "Agua"}</p>
              <div className="grid grid-cols-4 gap-2" role="listbox" aria-label="Tipos de agua">
                {WATER_TYPES.map((type, index) => {
                  const active = index === settings.waterType;
                  return (
                    <button
                      key={type.id}
                      type="button"
                      role="option"
                      aria-selected={active}
                      title={type.label}
                      onClick={() => {
                        if (index === settings.waterType) return;
                        selectOption({ waterType: index });
                      }}
                      className={`aspect-square rounded-lg border-2 ${
                        active ? "border-white" : "border-transparent hover:border-white/70"
                      }`}
                      style={{ background: `#${type.color.toString(16).padStart(6, "0")}` }}
                    >
                      <span className="sr-only">{type.label}</span>
                    </button>
                  );
                })}
              </div>
              <p className="rounded-xl bg-white/55 px-3 py-3 text-center text-[13px] leading-relaxed text-[#1f5f86]">
                Haz clic en un terreno hundido para llenarlo. El agua sube hasta el borde, sin rebosar. Vuelve a hacer
                clic para quitarla.
              </p>
            </>
          ) : null}
        </div>
      </div>

      <p className="pointer-events-none absolute bottom-5 left-5 z-30 text-[11px] uppercase tracking-[0.16em] text-white/50">
        WASD move · Q/E height · RMB look · LMB sculpt/paint/water/place
      </p>
    </>
  );
}
