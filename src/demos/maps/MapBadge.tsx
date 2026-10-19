export default function MapBadge({
  label,
  dot = "bg-lime-400",
  onReset,
}: {
  label: string;
  dot?: string;
  onReset?: () => void;
}) {
  return (
    <div className="absolute bottom-4 left-4 z-10 flex flex-wrap items-center gap-2">
      <div className="pointer-events-none flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
        <span className={`inline-block h-2 w-2 rounded-full ${dot}`} />
        {label}
      </div>
      {onReset ? (
        <button
          type="button"
          onClick={onReset}
          className="rounded-full border border-white/15 bg-black/70 px-3 py-1.5 text-xs font-medium text-white backdrop-blur hover:bg-white/10"
        >
          Reset view
        </button>
      ) : null}
    </div>
  );
}
