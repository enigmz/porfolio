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
    <div className="relative h-dvh w-full overflow-hidden bg-[#05070c] text-white">
      <header className="liquid-header absolute inset-x-0 top-0 z-20 flex items-center justify-between px-5 py-4">
        <div className="pointer-events-auto flex items-center gap-4">
          <Link href="/" className="site-mark" aria-label="Home">
            I
          </Link>
          <Link href={backHref} className="liquid-link">
            ← {backLabel}
          </Link>
          <h1 className="hidden text-sm font-medium tracking-wide text-white/90 sm:block">
            {title}
          </h1>
        </div>
        <a
          href={docsHref}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-pill btn-ghost pointer-events-auto py-2 text-[10px]"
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
        className={`liquid-caption pointer-events-none absolute bottom-5 z-20 max-w-sm px-5 py-4 ${
          asideClassName ?? "right-5"
        }`}
      >
        <p className="liquid-kicker">What this shows</p>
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
