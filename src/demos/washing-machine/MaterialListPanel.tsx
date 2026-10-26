"use client";

import { useMemo, useState } from "react";
import LiveAside, { ColorPicker, Slider, Toggle } from "@/components/LiveAside";
import CameraOrbitPanel from "./CameraOrbitPanel";
import {
  WASHER_COLOR_PRESETS,
  materialLabel,
  type CameraOrbit,
  type MaterialEdit,
  type WashingMachineSettings,
} from "./config";

export default function MaterialListPanel({
  settings,
  status,
  progress,
  onChange,
  onSelect,
  onPatchMaterial,
  onResetMaterial,
  camera,
  onCameraChange,
  title = "Materials",
  subtitle = "washing_machine.glb · live PBR edits",
  colorPresets = WASHER_COLOR_PRESETS,
  hasAnimation = true,
  hasEmissive = true,
  hasCamera = true,
  hasOpacity = true,
}: {
  settings: WashingMachineSettings;
  status: string;
  progress?: number | null;
  onChange: (patch: Partial<WashingMachineSettings>) => void;
  onSelect: (name: string) => void;
  onPatchMaterial: (name: string, patch: Partial<MaterialEdit>) => void;
  onResetMaterial: (name: string) => void;
  camera?: CameraOrbit;
  onCameraChange?: (patch: Partial<CameraOrbit>) => void;
  title?: string;
  subtitle?: string;
  colorPresets?: string[];
  hasAnimation?: boolean;
  hasEmissive?: boolean;
  hasCamera?: boolean;
  hasOpacity?: boolean;
}) {
  const [query, setQuery] = useState("");
  const names = Object.keys(settings.materials);
  const visible = useMemo(() => {
    const list = Object.keys(settings.materials);
    const needle = query.trim().toLowerCase();
    const filtered = needle
      ? list.filter((name) => materialLabel(name).toLowerCase().includes(needle))
      : list;
    return filtered.sort((a, b) => materialLabel(a).localeCompare(materialLabel(b)));
  }, [query, settings.materials]);
  const selected = settings.materials[settings.selected];
  const percent =
    progress != null && Number.isFinite(progress)
      ? Math.round(Math.min(1, Math.max(0, progress)) * 100)
      : null;

  return (
    <LiveAside title={title} subtitle={subtitle}>
      <Toggle
        label="Auto rotate"
        checked={settings.autoRotate}
        onChange={(autoRotate) => onChange({ autoRotate })}
      />
      {hasAnimation ? (
        <Toggle
          label="Play animation"
          checked={settings.playAnimation}
          onChange={(playAnimation) => onChange({ playAnimation })}
        />
      ) : null}
      <Slider
        label="Environment"
        value={settings.envIntensity}
        min={0}
        max={2}
        step={0.05}
        onChange={(envIntensity) => onChange({ envIntensity })}
      />
      {hasCamera && camera && onCameraChange ? (
        <CameraOrbitPanel value={camera} onChange={onCameraChange} />
      ) : null}

      {names.length === 0 ? (
        <p className="text-xs text-white/55">{status}</p>
      ) : (
        <fieldset>
          <legend className="text-xs uppercase tracking-widest text-white/50">On this model</legend>
          {names.length > 8 ? (
            <label className="mt-2 block">
              <span className="sr-only">Filter materials</span>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={`Filter ${names.length} materials`}
                className="w-full rounded border border-white/15 bg-black/40 px-2.5 py-1.5 text-sm text-white placeholder:text-white/35 outline-none focus:border-cyan-300/70"
              />
            </label>
          ) : null}
          <div className="mt-2 grid max-h-[min(22rem,40vh)] gap-1.5 overflow-auto pr-1" role="listbox" aria-label="Model materials">
            {visible.length === 0 ? (
              <p className="px-1 py-2 text-xs text-white/50">No materials match.</p>
            ) : null}
            {visible.map((name) => {
              const active = name === settings.selected;
              const swatch = settings.materials[name]?.color ?? "#ffffff";
              return (
                <button
                  key={name}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => onSelect(name)}
                  className={`flex items-center gap-2 rounded border px-2.5 py-2 text-left text-sm ${
                    active
                      ? "border-cyan-300/70 bg-white/10 text-white"
                      : "border-white/10 bg-black/30 text-white/80 hover:border-white/25"
                  }`}
                >
                  <span
                    className="h-4 w-4 shrink-0 rounded-full border border-white/25"
                    style={{ backgroundColor: swatch }}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1 truncate">{materialLabel(name)}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      {selected ? (
        <div className="space-y-4 border-t border-white/10 pt-4">
          <p className="text-xs uppercase tracking-widest text-white/50">
            {materialLabel(settings.selected)}
          </p>
          <ColorPicker
            label="Tint"
            value={selected.color}
            presets={colorPresets}
            onChange={(color) => onPatchMaterial(settings.selected, { color })}
          />
          <Slider
            label="Metalness"
            value={selected.metalness}
            min={0}
            max={1}
            step={0.01}
            onChange={(metalness) => onPatchMaterial(settings.selected, { metalness })}
          />
          <Slider
            label="Roughness"
            value={selected.roughness}
            min={0}
            max={1}
            step={0.01}
            onChange={(roughness) => onPatchMaterial(settings.selected, { roughness })}
          />
          {hasOpacity ? (
            <Slider
              label="Opacity"
              value={selected.opacity}
              min={0}
              max={1}
              step={0.01}
              onChange={(opacity) => onPatchMaterial(settings.selected, { opacity })}
            />
          ) : null}
          {hasEmissive ? (
            <Slider
              label="Emissive"
              value={selected.emissive}
              min={0}
              max={8}
              step={0.05}
              onChange={(emissive) => onPatchMaterial(settings.selected, { emissive })}
            />
          ) : null}
          <button
            type="button"
            onClick={() => onResetMaterial(settings.selected)}
            className="w-full rounded border border-white/15 px-2 py-1.5 text-xs text-white/80 hover:border-white/35"
          >
            Reset this material
          </button>
        </div>
      ) : null}

      {percent != null && percent < 100 ? (
        <div>
          <p className="text-xs text-white/50">Load</p>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full bg-cyan-300 transition-[width]" style={{ width: `${percent}%` }} />
          </div>
        </div>
      ) : null}
      <p aria-live="polite" className="text-xs text-white/55">
        {status}. Tint multiplies the albedo texture — white leaves it unchanged.
      </p>
    </LiveAside>
  );
}
