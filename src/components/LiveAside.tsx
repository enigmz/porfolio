"use client";

import { useEffect, useState, type ReactNode } from "react";

export default function LiveAside({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <div
      role="region"
      aria-label={title}
      className="liquid-aside relative z-10 flex h-full min-h-0 w-[min(22rem,40vw)] shrink-0 flex-col text-white"
    >
      <div className="liquid-aside-head shrink-0 px-5 pb-4 pt-[4.75rem]">
        <h2 className="liquid-kicker">{title}</h2>
        {subtitle ? <p className="mt-1 text-[11px] text-white/55">{subtitle}</p> : null}
      </div>
      <div className="min-h-0 flex-1 space-y-5 overflow-auto px-5 py-4">{children}</div>
    </div>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format = (item) => item.toFixed(2),
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-xs text-white/50">
        {label}
        <span className="text-white/80">{format(value)}</span>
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

export function ColorPicker({
  label,
  value,
  onChange,
  presets = [],
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
  presets?: string[];
}) {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  return (
    <div>
      <span className="flex items-center justify-between text-xs text-white/50">
        {label}
        <span className="font-mono text-white/80">{value}</span>
      </span>
      <div className="mt-1 flex items-center gap-2">
        <input
          type="color"
          value={value}
          onChange={(event) => onChange(event.target.value.toLowerCase())}
          aria-label={label}
          className="h-9 w-12 cursor-pointer rounded border border-white/15 bg-black/40 p-0.5"
        />
        <input
          type="text"
          value={draft}
          spellCheck={false}
          onChange={(event) => {
            const next = event.target.value;
            setDraft(next);
            const hex = normalizeHex(next);
            if (hex) onChange(hex);
          }}
          onBlur={() => setDraft(value)}
          className="min-w-0 flex-1 rounded border border-white/15 bg-black/40 px-2 py-1.5 font-mono text-sm text-white outline-none focus:border-cyan-300/60"
        />
      </div>
      {presets.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {presets.map((hex) => (
            <button
              key={hex}
              type="button"
              aria-label={hex}
              title={hex}
              onClick={() => onChange(hex)}
              className={`h-6 w-6 rounded-full border ${
                value === hex ? "border-white" : "border-white/20"
              }`}
              style={{ backgroundColor: hex }}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function normalizeHex(value: string) {
  const match = value.trim().replace(/^#/, "").match(/^([0-9a-fA-F]{6})$/);
  return match ? `#${match[1].toLowerCase()}` : null;
}

export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 text-sm text-white/80">
      {label}
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 accent-cyan-300"
      />
    </label>
  );
}
