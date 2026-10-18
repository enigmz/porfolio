import BackendStatus from "@/components/BackendStatus";
import SpotlightCard from "@/components/SpotlightCard";
import { libraryList } from "@/demos/registry";

export default function Home() {
  return (
    <div className="min-h-dvh bg-[#0a0a0f] text-white">
      <div className="mx-auto flex max-w-5xl flex-col gap-16 px-6 py-24">
        <header className="flex flex-col gap-6">
          <BackendStatus />
          <h1 className="text-4xl font-semibold tracking-tight sm:text-6xl">
            Real-time graphics on the web
          </h1>
          <p className="max-w-2xl text-lg text-white/60">
            A portfolio exploring real-time graphics and data visualization on
            the web — 3D scenes on WebGPU/WebGL with Three.js, Babylon.js and
            PlayCanvas, plus data-driven visuals with D3.js.
          </p>
        </header>

        <section className="grid gap-6 sm:grid-cols-2">
          {libraryList.map((library) => (
            <SpotlightCard
              key={library.id}
              href={`/${library.id}`}
              className={`group block overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br ${library.accent} p-6 transition-transform hover:-translate-y-1`}
            >
              <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-white/50">
                <span className={`h-2 w-2 rounded-full ${library.dot}`} />
                {library.demos.length} demo{library.demos.length === 1 ? "" : "s"}
              </div>
              <h2 className="mt-4 text-2xl font-semibold">{library.name}</h2>
              <p className="mt-2 text-sm text-white/60">{library.tagline}</p>
              <span className="mt-6 inline-block text-sm font-medium text-white/80 transition-transform group-hover:translate-x-1">
                View demos →
              </span>
            </SpotlightCard>
          ))}
        </section>

        <footer className="border-t border-white/10 pt-8 text-sm text-white/40">
          Built with Next.js, React & TypeScript · WebGPU / WebGL
        </footer>
      </div>
    </div>
  );
}
