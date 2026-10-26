"use client";

import LiveAside, { Slider, Toggle } from "@/components/LiveAside";
import type { PickSettings } from "./config";

export default function PickPanel({
  settings,
  onChange,
  selected,
}: {
  settings: PickSettings;
  onChange: (patch: Partial<PickSettings>) => void;
  selected: string;
}) {
  return (
    <LiveAside title="Picker" subtitle="Click a part · highlight + explode">
      <Toggle
        label="Auto rotate"
        checked={settings.autoRotate}
        onChange={(autoRotate) => onChange({ autoRotate })}
      />
      <Slider
        label="Explode"
        value={settings.explode}
        min={0}
        max={1}
        step={0.01}
        onChange={(explode) => onChange({ explode })}
      />
      <p aria-live="polite" className="text-sm text-white/80">
        {selected ? `Selected · ${selected}` : "Click a mesh to select it"}
      </p>
      <p className="text-xs text-white/55">
        A tap under 4px of drag counts as a pick, so orbit still works.
      </p>
    </LiveAside>
  );
}
