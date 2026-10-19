import Link from "next/link";
import SpotlightCard from "@/components/SpotlightCard";
import type { LibraryMeta } from "@/demos/registry";

export default function LibraryIndex({ library }: { library: LibraryMeta }) {
  return (
    <div className="min-h-dvh bg-[#0a0a0f] text-white">
      <main id="main-content" tabIndex={-1} className="mx-auto flex max-w-5xl flex-col gap-12 px-6 py-16 outline-none">
        <header className="flex flex-col gap-6">
          <div className="flex items-center justify-between">
            <Link
              href="/"
              className="rounded-md border border-white/10 px-3 py-1.5 text-sm text-white/70 transition-colors hover:bg-white/5 hover:text-white"
            >
              ← Home
            </Link>
            <a
              href={library.docsHref}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-white/55 transition-colors hover:text-white"
            >
              {library.docsLabel} ↗
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </div>
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-white/50">
              <span className={`h-2 w-2 rounded-full ${library.dot}`} />
              {library.demos.length} demo{library.demos.length === 1 ? "" : "s"}
            </div>
            <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
              {library.name}
            </h1>
            <p className="max-w-2xl text-lg text-white/60">{library.tagline}</p>
          </div>
        </header>

        <section aria-label={`${library.name} demos`} className="grid gap-6 sm:grid-cols-2">
          {library.demos.map((demo) => (
            <SpotlightCard
              key={demo.slug}
              href={`/${library.id}/${demo.slug}`}
              className={`group block overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br ${library.accent} p-6 transition-transform hover:-translate-y-1`}
            >
              <h2 className="text-2xl font-semibold">{demo.title}</h2>
              <p className="mt-2 text-sm text-white/60">{demo.description}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {demo.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-white/10 bg-black/20 px-2.5 py-1 text-xs text-white/60"
                  >
                    {tag}
                  </span>
                ))}
              </div>
              <span className="mt-6 inline-block text-sm font-medium text-white/80 transition-transform group-hover:translate-x-1">
                Open demo →
              </span>
            </SpotlightCard>
          ))}
        </section>
      </main>
    </div>
  );
}
