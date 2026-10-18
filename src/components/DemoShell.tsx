import Link from "next/link";
import type { ReactNode } from "react";

type DemoShellProps = {
  title: string;
  description: string;
  docsHref: string;
  docsLabel: string;
  backHref?: string;
  backLabel?: string;
  children: ReactNode;
};

export default function DemoShell({
  title,
  description,
  docsHref,
  docsLabel,
  backHref = "/",
  backLabel = "Back",
  children,
}: DemoShellProps) {
  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#0a0a0f] text-white">
      <main className="absolute inset-0">{children}</main>
      <header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between border-b border-white/10 bg-black/40 px-5 py-3 backdrop-blur">
        <div className="flex items-center gap-4">
          <Link
            href={backHref}
            className="rounded-md border border-white/10 bg-black/20 px-3 py-1.5 text-sm text-white/70 transition-colors hover:bg-white/10 hover:text-white"
          >
            ← {backLabel}
          </Link>
          <div>
            <h1 className="text-sm font-semibold">{title}</h1>
            <p className="text-xs text-white/50">{description}</p>
          </div>
        </div>
        <a
          href={docsHref}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-white/50 transition-colors hover:text-white"
        >
          {docsLabel} ↗
        </a>
      </header>
    </div>
  );
}
