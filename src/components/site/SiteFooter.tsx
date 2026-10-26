import Link from "next/link";

const TOOLS = [
  "Three.js",
  "Babylon.js",
  "PlayCanvas",
  "D3.js",
  "Leaflet",
  "Mapbox",
  "WebGPU",
  "WebGL",
  "Next.js",
  "React",
  "TypeScript",
];

export default function SiteFooter() {
  return (
    <footer className="relative z-10">
      <section id="about" className="section grid gap-8 border-t border-white/10 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="section-kicker">My process</p>
          <h2 className="section-title">From concept to real-time.</h2>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/55">
            A hybrid workflow of engines, live panels and iteration — turning ideas into
            interactive graphics on the web.
          </p>
        </div>
        <ol className="grid gap-4 sm:grid-cols-2">
          {[
            ["01", "Explore", "Compare engines, references and the right backend."],
            ["02", "Prototype", "Load models, maps or data and find the core interaction."],
            ["03", "Polish", "Live panels, lighting, shaders and performance."],
            ["04", "Ship", "The same demo on WebGPU with a WebGL fallback."],
          ].map(([n, title, copy]) => (
            <li key={n}>
              <p className="text-[10px] uppercase tracking-[0.28em] text-cyan-200/80">{n}</p>
              <p className="mt-1 font-medium">{title}</p>
              <p className="mt-1 text-sm text-white/50">{copy}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="section border-t border-white/10">
        <p className="section-kicker">Tools & technologies</p>
        <h2 className="section-title">Built for the modern web.</h2>
        <ul className="mt-6 flex flex-wrap gap-2">
          {TOOLS.map((tool) => (
            <li
              key={tool}
              className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] uppercase tracking-[0.16em] text-white/70"
            >
              {tool}
            </li>
          ))}
        </ul>
      </section>

      <section
        id="contact"
        className="relative overflow-hidden border-t border-white/10 px-6 py-20"
      >
        <div className="scene-mapbox pointer-events-none absolute inset-0 opacity-40" aria-hidden />
        <div className="relative mx-auto flex max-w-5xl flex-col gap-4">
          <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            Let’s build something extraordinary.
          </h2>
          <p className="max-w-xl text-white/60">
            Open to realtime graphics, maps and interactive data on the web.
          </p>
          <div className="mt-2 flex flex-wrap gap-3">
            <Link href="/three" className="btn-pill btn-solid">
              Open Three.js →
            </Link>
            <Link href="/d3" className="btn-pill btn-ghost">
              Open D3
            </Link>
          </div>
        </div>
      </section>
    </footer>
  );
}
