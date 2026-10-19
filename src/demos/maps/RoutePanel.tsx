"use client";

import { formatDistance, formatDuration, routeCities, type RouteResult } from "./routing";

export default function RoutePanel({
  origin,
  dest,
  onOrigin,
  onDest,
  result,
  status,
  error,
  engine,
}: {
  origin: string;
  dest: string;
  onOrigin: (name: string) => void;
  onDest: (name: string) => void;
  result: RouteResult | null;
  status: "loading" | "ready" | "error";
  error: string | null;
  engine: string;
}) {
  const summary =
    status === "loading"
      ? "Routing"
      : status === "error"
        ? (error ?? "Route failed")
        : result
          ? `${formatDistance(result.distanceKm)} · ${formatDuration(result.durationMin)}`
          : "Pick two cities";

  return (
    <div
      role="region"
      aria-label="Route"
      className="absolute left-4 top-16 z-10 w-72 rounded-xl border border-white/10 bg-black/70 text-white backdrop-blur"
    >
      <div className="border-b border-white/10 px-3 py-2">
        <h2 className="text-xs font-medium uppercase tracking-widest text-white/55">Route</h2>
        <p className="mt-1 text-xs text-white/55">{engine}</p>
      </div>
      <div className="flex flex-col gap-2 px-3 py-3">
        <label className="flex flex-col gap-1 text-xs text-white/55">
          From
          <select
            value={origin}
            onChange={(event) => onOrigin(event.target.value)}
            className="rounded-md border border-white/10 bg-black/40 px-2 py-1.5 text-sm text-white focus:border-white/25"
          >
            {routeCities.map((city) => (
              <option key={city.name} value={city.name}>
                {city.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-white/55">
          To
          <select
            value={dest}
            onChange={(event) => onDest(event.target.value)}
            className="rounded-md border border-white/10 bg-black/40 px-2 py-1.5 text-sm text-white focus:border-white/25"
          >
            {routeCities.map((city) => (
              <option key={city.name} value={city.name}>
                {city.name}
              </option>
            ))}
          </select>
        </label>
        <p aria-live="polite" aria-atomic="true" className="text-sm text-white/80">
          {summary}
        </p>
      </div>
    </div>
  );
}
