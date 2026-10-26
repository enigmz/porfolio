"use client";

import type { GltfSettings } from "./config";
import type { ModelViewerSpec } from "./spec";

export default function GltfPanel({
  spec,
  settings,
  onChange,
  status,
  progress,
  clips,
  clip,
  onClipChange,
}: {
  spec: ModelViewerSpec;
  settings: GltfSettings;
  onChange: (patch: Partial<GltfSettings>) => void;
  status: string;
  progress?: number | null;
  clips?: string[];
  clip?: string;
  onClipChange?: (name: string) => void;
}) {
  const percent =
    progress != null && Number.isFinite(progress) ? Math.round(Math.min(1, Math.max(0, progress)) * 100) : null;

  return (
    <div
      role="region"
      aria-label="Model controls"
      className="liquid-aside relative z-10 flex h-full min-h-0 w-[min(22rem,40vw)] shrink-0 flex-col text-white"
    >
      <div className="liquid-aside-head shrink-0 px-5 pb-4 pt-[4.75rem]">
        <h2 className="liquid-kicker">{spec.panelTitle}</h2>
        <p className="mt-1 text-[11px] text-white/55">
          {spec.fileName ? spec.fileName : "Waiting for a .glb in public/model"}
        </p>
      </div>
      <div className="min-h-0 flex-1 space-y-5 overflow-auto px-5 py-4">
        {spec.site ? (
          <div className="space-y-1.5">
            <p className="text-sm text-white/90">{spec.site.title}</p>
            <p className="text-xs text-white/60">{spec.site.place}</p>
            {spec.site.coordinates ? (
              <p className="font-mono text-[11px] text-white/70">{spec.site.coordinates}</p>
            ) : null}
            <p className="text-xs text-white/55">{spec.site.note}</p>
            {spec.site.mapHref ? (
              <a
                href={spec.site.mapHref}
                target="_blank"
                rel="noreferrer"
                className="inline-block text-xs text-cyan-300 underline-offset-2 hover:underline"
              >
                OpenStreetMap
              </a>
            ) : null}
          </div>
        ) : null}
        {clips && clips.length > 0 && onClipChange ? (
          <label className="block text-sm text-white/80">
            Clip
            <select
              value={clip}
              onChange={(event) => onClipChange(event.target.value)}
              className="mt-1 w-full rounded border border-white/15 bg-black/40 px-2 py-1.5 text-sm text-white"
            >
              {clips.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <label className="flex items-center justify-between gap-3 text-sm text-white/80">
          Auto rotate
          <input
            type="checkbox"
            checked={settings.autoRotate}
            onChange={(event) => onChange({ autoRotate: event.target.checked })}
            className="h-4 w-4 accent-cyan-300"
          />
        </label>
        <label className="flex items-center justify-between gap-3 text-sm text-white/80">
          Shadows
          <input
            type="checkbox"
            checked={settings.shadows}
            onChange={(event) => onChange({ shadows: event.target.checked })}
            className="h-4 w-4 accent-cyan-300"
          />
        </label>
        <Slider
          label="Environment"
          value={settings.envIntensity}
          min={0}
          max={2}
          step={0.05}
          onChange={(envIntensity) => onChange({ envIntensity })}
        />
        <Slider
          label="Exposure"
          value={settings.exposure}
          min={0.4}
          max={1.8}
          step={0.05}
          onChange={(exposure) => onChange({ exposure })}
        />
        <Slider
          label="Key light"
          value={settings.lightIntensity}
          min={0.2}
          max={3}
          step={0.05}
          onChange={(lightIntensity) => onChange({ lightIntensity })}
        />
        {percent != null && percent < 100 ? (
          <div>
            <p className="text-xs text-white/50">Load</p>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full bg-cyan-300 transition-[width]" style={{ width: `${percent}%` }} />
            </div>
          </div>
        ) : null}
        <p aria-live="polite" className="text-xs text-white/55">
          {spec.href ? status : spec.waitingHint}
        </p>
      </div>
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-xs text-white/50">
        {label}
        <span className="text-white/80">{value.toFixed(2)}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-1 w-full accent-cyan-300"
      />
    </label>
  );
}
