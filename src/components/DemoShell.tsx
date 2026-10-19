import Link from "next/link";
import type { ReactNode } from "react";

type DemoShellProps = {
  title: string;
  description: string;
  tags?: string[];
  docsHref: string;
  docsLabel: string;
  backHref?: string;
  backLabel?: string;
  asideClassName?: string;
  children: ReactNode;
};

export default function DemoShell({
  title,
  description,
  tags = [],
  docsHref,
  docsLabel,
  backHref = "/",
  backLabel = "Back",
  asideClassName,
  children,
}: DemoShellProps) {
  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#0a0a0f] text-white">
      <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between border-b border-white/10 bg-black/40 px-5 py-3 backdrop-blur">
        <div className="flex items-center gap-4">
          <Link
            href={backHref}
            className="rounded-md border border-white/10 bg-black/20 px-3 py-1.5 text-sm text-white/70 transition-colors hover:bg-white/10 hover:text-white"
          >
            ← {backLabel}
          </Link>
          <div>
            <h1 className="text-base font-semibold">{title}</h1>
          </div>
        </div>
        <a
          href={docsHref}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-white/55 transition-colors hover:text-white"
        >
          {docsLabel} ↗
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        aria-label={title}
        aria-describedby="demo-description"
        className="absolute inset-0 z-0 isolate outline-none"
      >
        {children}
      </main>

      <aside
        id="demo-description"
        aria-label="What this shows"
        className={`pointer-events-none absolute bottom-4 z-20 max-w-sm rounded-xl border border-white/10 bg-black/55 px-4 py-3.5 backdrop-blur ${
          asideClassName ?? "right-4"
        }`}
      >
        <p className="text-xs font-medium uppercase tracking-widest text-white/55">
          What this shows
        </p>
        <p className="mt-2 text-sm leading-relaxed text-white/90">{description}</p>
        {tags.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-white/70"
              >
                {tag}
              </span>
            ))}
          </div>
        ) : null}
      </aside>
    </div>
  );
}
