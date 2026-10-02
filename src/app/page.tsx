import Link from "next/link";
import BackendStatus from "@/components/BackendStatus";

const demos = [
  {
    href: "/three",
    name: "Three.js",
    tagline: "WebGPURenderer with automatic WebGL2 fallback",
    accent: "from-indigo-500/20 to-cyan-500/10",
    dot: "bg-emerald-400",
  },
  {
    href: "/babylon",
    name: "Babylon.js",
    tagline: "WebGPUEngine with automatic WebGL2 fallback",
    accent: "from-amber-500/20 to-rose-500/10",
    dot: "bg-amber-400",
  },
];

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
            A portfolio exploring WebGPU and WebGL through interactive scenes
            built with both Three.js and Babylon.js. Each demo picks the fastest
            backend your browser supports.
          </p>
        </header>

        <section className="grid gap-6 sm:grid-cols-2">
          {demos.map((demo) => (
            <Link
              key={demo.href}
              href={demo.href}
              className={`group relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br ${demo.accent} p-6 transition-transform hover:-translate-y-1`}
            >
              <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-white/50">
                <span className={`h-2 w-2 rounded-full ${demo.dot}`} />
                Live demo
              </div>
              <h2 className="mt-4 text-2xl font-semibold">{demo.name}</h2>
              <p className="mt-2 text-sm text-white/60">{demo.tagline}</p>
              <span className="mt-6 inline-block text-sm font-medium text-white/80 transition-transform group-hover:translate-x-1">
                Open demo →
              </span>
            </Link>
          ))}
        </section>

        <footer className="border-t border-white/10 pt-8 text-sm text-white/40">
          Built with Next.js, React & TypeScript · WebGPU / WebGL
        </footer>
      </div>
    </div>
  );
}
