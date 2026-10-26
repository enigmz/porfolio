"use client";

import LiveAside, { ColorPicker, Slider, Toggle } from "@/components/LiveAside";
import { MATERIAL_COLOR_PRESETS, type MaterialSettings } from "./config";

export default function MaterialPanel({
  settings,
  onChange,
}: {
  settings: MaterialSettings;
  onChange: (patch: Partial<MaterialSettings>) => void;
}) {
  return (
    <LiveAside title="Material" subtitle="PBR ball · same controls in every engine">
      <Toggle
        label="Auto rotate"
        checked={settings.autoRotate}
        onChange={(autoRotate) => onChange({ autoRotate })}
      />
      <ColorPicker
        label="Albedo"
        value={settings.color}
        presets={MATERIAL_COLOR_PRESETS}
        onChange={(color) => onChange({ color })}
      />
      <Slider
        label="Metalness"
        value={settings.metalness}
        min={0}
        max={1}
        step={0.01}
        onChange={(metalness) => onChange({ metalness })}
      />
      <Slider
        label="Roughness"
        value={settings.roughness}
        min={0}
        max={1}
        step={0.01}
        onChange={(roughness) => onChange({ roughness })}
      />
      <Slider
        label="Environment"
        value={settings.envIntensity}
        min={0}
        max={2}
        step={0.05}
        onChange={(envIntensity) => onChange({ envIntensity })}
      />
      <p className="text-xs text-white/55">
        Pick a color or paste a hex. The new albedo washes across the meshes like water.
      </p>
    </LiveAside>
  );
}
