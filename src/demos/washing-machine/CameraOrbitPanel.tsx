"use client";

import { Slider } from "@/components/LiveAside";
import { type CameraOrbit } from "./config";

function fmtAngle(value: number) {
  return `${value.toFixed(3)} · ${Math.round((value * 180) / Math.PI)}°`;
}

export default function CameraOrbitPanel({
  value,
  onChange,
}: {
  value: CameraOrbit;
  onChange: (patch: Partial<CameraOrbit>) => void;
}) {
  const snippet = [
    `alpha: ${value.alpha.toFixed(3)}`,
    `beta: ${value.beta.toFixed(3)}`,
    `radius: ${value.radius.toFixed(3)}`,
    `targetX: ${(value.targetX ?? 0).toFixed(3)}`,
    `targetY: ${(value.targetY ?? 0).toFixed(3)}`,
    `targetZ: ${(value.targetZ ?? 0).toFixed(3)}`,
  ].join("\n");

  return (
    <fieldset className="space-y-3">
      <legend className="text-xs uppercase tracking-widest text-white/50">Camera</legend>
      <p className="text-[11px] text-white/45">
        Alpha / beta in radians. Target is the look-at point. Orbit, pan or drag the sliders, then copy the values.
      </p>
      <Slider
        label="Alpha"
        value={value.alpha}
        min={-Math.PI}
        max={Math.PI}
        step={0.01}
        format={fmtAngle}
        onChange={(alpha) => onChange({ alpha })}
      />
      <Slider
        label="Beta"
        value={value.beta}
        min={0.05}
        max={Math.PI - 0.05}
        step={0.01}
        format={fmtAngle}
        onChange={(beta) => onChange({ beta })}
      />
      <Slider
        label="Radius"
        value={value.radius}
        min={0.15}
        max={20}
        step={0.01}
        onChange={(radius) => onChange({ radius })}
      />
      <Slider
        label="Target X"
        value={value.targetX ?? 0}
        min={-4}
        max={4}
        step={0.01}
        onChange={(targetX) => onChange({ targetX })}
      />
      <Slider
        label="Target Y"
        value={value.targetY ?? 0}
        min={-4}
        max={4}
        step={0.01}
        onChange={(targetY) => onChange({ targetY })}
      />
      <Slider
        label="Target Z"
        value={value.targetZ ?? 0}
        min={-4}
        max={4}
        step={0.01}
        onChange={(targetZ) => onChange({ targetZ })}
      />
      <pre className="rounded border border-white/10 bg-black/40 px-2.5 py-2 font-mono text-[11px] text-cyan-100/90">
        {snippet}
      </pre>
      <button
        type="button"
        onClick={() => void navigator.clipboard.writeText(snippet)}
        className="w-full rounded border border-white/15 px-2 py-1.5 text-xs text-white/80 hover:border-white/35"
      >
        Copy camera values
      </button>
    </fieldset>
  );
}
