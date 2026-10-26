export default function LoadOverlay({
  label,
  progress,
}: {
  label: string;
  progress: number | null;
}) {
  const percent =
    progress != null && Number.isFinite(progress) ? Math.round(Math.min(1, Math.max(0, progress)) * 100) : null;

  return (
    <div className="absolute inset-0 z-[1] flex items-center justify-center bg-[#0a0a0f]/70 px-6">
      <div className="w-64 max-w-full">
        <p className="text-center text-sm text-white/80">{label}</p>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full bg-cyan-300 transition-[width]"
            style={{ width: `${percent ?? 18}%` }}
          />
        </div>
        <p className="mt-2 text-center text-xs text-white/50">
          {percent == null ? "Preparing…" : `${percent}%`}
        </p>
      </div>
    </div>
  );
}
