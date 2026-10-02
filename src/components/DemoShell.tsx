import Link from "next/link";
import type { ReactNode } from "react";

type DemoShellProps = {
  title: string;
  description: string;
  docsHref: string;
  docsLabel: string;
  children: ReactNode;
};

export default function DemoShell({
  title,
  description,
  docsHref,
  docsLabel,
  children,
}: DemoShellProps) {
  return (
    <div className="flex h-dvh flex-col bg-[#0a0a0f] text-white">
      <header className="flex items-center justify-between border-b border-white/10 px-5 py-3">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="rounded-md border border-white/10 px-3 py-1.5 text-sm text-white/70 transition-colors hover:bg-white/5 hover:text-white"
          >
            ← Back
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
      <main className="relative flex-1">{children}</main>
    </div>
  );
}
