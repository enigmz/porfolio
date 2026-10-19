export default function SceneLoader({ label }: { label: string }) {
  return (
    <div className="flex h-full w-full items-center justify-center bg-[#0a0a0f]">
      <div role="status" className="flex flex-col items-center gap-3 text-sm text-white/60">
        <span aria-hidden className="h-6 w-6 animate-spin rounded-full border-2 border-white/20 border-t-white/80" />
        Loading {label} scene…
      </div>
    </div>
  );
}
