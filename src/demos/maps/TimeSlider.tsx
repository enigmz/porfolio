"use client";

import { MONTH_LABELS } from "./time-events";

export default function TimeSlider({
  month,
  onChange,
  visible,
  total,
}: {
  month: number;
  onChange: (month: number) => void;
  visible: number;
  total: number;
}) {
  const label = `${MONTH_LABELS[month]} 2025`;
  return (
    <div
      role="region"
      aria-label="Time filter"
      className="absolute left-4 top-16 z-10 w-72 rounded-xl border border-white/10 bg-black/70 text-white backdrop-blur"
    >
      <h2 className="border-b border-white/10 px-3 py-2 text-xs font-medium uppercase tracking-widest text-white/55">
        Time filter
      </h2>
      <div className="flex flex-col gap-2 px-3 py-3">
        <label className="flex flex-col gap-1 text-xs text-white/55">
          {label}
          <input
            type="range"
            min={0}
            max={11}
            step={1}
            value={month}
            aria-valuemin={0}
            aria-valuemax={11}
            aria-valuenow={month}
            aria-valuetext={label}
            onChange={(event) => onChange(Number(event.target.value))}
            className="w-full accent-cyan-300"
          />
        </label>
        <p aria-live="polite" className="text-sm text-white/80">
          {visible.toLocaleString()} of {total.toLocaleString()} events
        </p>
        <p className="flex flex-wrap gap-2 text-xs text-white/55">
          <span className="flex items-center gap-1">
            <span aria-hidden className="h-2 w-2 rounded-full bg-cyan-300" /> open
          </span>
          <span className="flex items-center gap-1">
            <span aria-hidden className="h-2 w-2 rounded-full bg-pink-400" /> close
          </span>
          <span className="flex items-center gap-1">
            <span aria-hidden className="h-2 w-2 rounded-full bg-amber-300" /> visit
          </span>
        </p>
      </div>
    </div>
  );
}
