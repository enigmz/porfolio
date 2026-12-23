import Image from "next/image";
import Link from "next/link";
import { contactLinks, profile } from "@/lib/profile";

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
      <section id="about" className="section scroll-mt-24 border-t border-white/10">
        <div className="grid items-start gap-10 lg:grid-cols-[18rem_1fr]">
          <figure className="about-portrait mx-auto lg:mx-0">
            <Image
              src={profile.photo}
              alt={profile.photoAlt}
              fill
              sizes="(max-width: 1024px) 288px, 320px"
              className="object-cover object-top"
            />
          </figure>
          <div>
            <p className="section-kicker">About</p>
            <h2 className="section-title">{profile.name}</h2>
            <p className="mt-2 text-sm text-cyan-100/80">
              {profile.role}
              <span className="text-white/35"> · </span>
              {profile.location}
            </p>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/55">{profile.bio}</p>
            <ul className="about-contact mt-6 grid gap-3 sm:grid-cols-3">
              {contactLinks.map((item) => (
                <li key={item.label}>
                  <p className="text-[10px] uppercase tracking-[0.28em] text-white/40">{item.label}</p>
                  <a
                    href={item.href}
                    className="mt-1 inline-block text-sm break-all"
                    {...(item.href.startsWith("http")
                      ? { target: "_blank", rel: "noreferrer" }
                      : {})}
                  >
                    {item.value}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="section-kicker">My process</p>
            <h3 className="section-title">From concept to real-time.</h3>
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
        </div>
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
        className="relative scroll-mt-24 overflow-hidden border-t border-white/10 px-6 py-20"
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
            <a href={`mailto:${profile.email}`} className="btn-pill btn-cyan">
              Email me →
            </a>
            <a
              href={profile.linkedin}
              className="btn-pill btn-solid"
              target="_blank"
              rel="noreferrer"
            >
              LinkedIn
            </a>
            <Link href="/three" className="btn-pill btn-ghost">
              Open Three.js
            </Link>
          </div>
        </div>
      </section>
    </footer>
  );
}
