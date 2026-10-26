import Link from "next/link";
import MediaCard from "@/components/site/MediaCard";
import SiteFooter from "@/components/site/SiteFooter";
import SiteNav from "@/components/site/SiteNav";
import { demoScene, libraryScene } from "@/components/site/scenes";
import type { LibraryMeta } from "@/demos/registry";

export default function LibraryIndex({ library }: { library: LibraryMeta }) {
  return (
    <div className="site-root">
      <SiteNav />
      <main id="main-content" tabIndex={-1} className="outline-none">
        <header className="relative overflow-hidden px-6 pb-12 pt-28">
          <div className={`scene ${libraryScene(library.id)} pointer-events-none absolute inset-0 opacity-40`} aria-hidden />
          <div className="relative mx-auto max-w-7xl">
            <div className="flex items-center justify-between">
              <Link href="/" className="liquid-link">
                ← Home
              </Link>
              <a
                href={library.docsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="liquid-link"
              >
                {library.docsLabel} ↗
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </div>
            <p className="section-kicker mt-8 flex items-center gap-2">
              <span className={`h-1.5 w-1.5 rounded-full ${library.dot}`} />
              {library.demos.length} demo{library.demos.length === 1 ? "" : "s"}
            </p>
            <h1 className="section-title mt-3 text-5xl">{library.name}</h1>
            <p className="mt-3 max-w-2xl text-lg text-white/60">{library.tagline}</p>
          </div>
        </header>

        <section aria-label={`${library.name} demos`} className="section pt-2">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {library.demos.map((demo) => (
              <MediaCard
                key={demo.slug}
                href={`/${library.id}/${demo.slug}`}
                title={demo.title}
                description={demo.description}
                tags={demo.tags}
                scene={demoScene(library.id, demo.slug)}
                wide
              />
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
