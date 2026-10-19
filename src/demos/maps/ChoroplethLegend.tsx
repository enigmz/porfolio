import { CHOROPLETH_BREAKS, colorForMetric } from "./spain-ccaa";

export default function ChoroplethLegend({
  title = "Remote-work index",
}: {
  title?: string;
}) {
  return (
    <div className="pointer-events-none absolute left-20 top-16 z-10 w-44 rounded-xl border border-white/10 bg-black/60 px-3 py-2.5 text-white backdrop-blur">
      <p className="text-xs font-medium text-white/80">{title}</p>
      <div className="mt-2 space-y-1">
        {CHOROPLETH_BREAKS.map((from, i) => {
          const to = CHOROPLETH_BREAKS[i + 1] ?? 85;
          const mid = (from + to) / 2;
          return (
            <div key={from} className="flex items-center gap-2 text-xs text-white/70">
              <span
                className="h-3 w-5 rounded-sm border border-white/10"
                style={{ background: colorForMetric(mid) }}
              />
              {from}–{to}
            </div>
          );
        })}
      </div>
    </div>
  );
}
