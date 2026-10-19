import type { ReactNode } from "react";

export default function DataPanel({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div
      role="region"
      aria-label={title}
      className="absolute left-4 top-16 z-10 w-72 rounded-xl border border-white/10 bg-black/70 text-white backdrop-blur"
    >
      <h2 className="border-b border-white/10 px-3 py-2 text-xs font-medium uppercase tracking-widest text-white/55">
        {title}
      </h2>
      <div className="px-3 py-2.5 text-sm text-white/80">{children}</div>
    </div>
  );
}
