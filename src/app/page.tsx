import Link from "next/link";
import HudRack from "@/components/site/HudRack";
import MediaCard from "@/components/site/MediaCard";
import SiteFooter from "@/components/site/SiteFooter";
import SiteNav from "@/components/site/SiteNav";
import HomeFlightMount from "@/components/site/HomeFlightMount";
import { demoScene, libraryScene } from "@/components/site/scenes";
import { getDemo, libraryList } from "@/demos/registry";

const FEATURED = [
  { libraryId: "three", slug: "baelo-claudia" },
  { libraryId: "three", slug: "bloom-nodes" },
  { libraryId: "three", slug: "material-lab" },
  { libraryId: "three", slug: "avatar-viewer" },
] as const;

export default function Home() {
  const demoCount = libraryList.reduce((sum, library) => sum + library.demos.length, 0);
  const featured = FEATURED.map((item) => {
    const demo = getDemo(item.libraryId, item.slug);
    return demo ? { ...item, demo } : null;
  }).filter((item) => item !== null);

  return (
    <div className="site-root site-root-flight">
      <HomeFlightMount />
      <SiteNav />
      <main id="main-content" tabIndex={-1} className="relative z-10 outline-none">
        <section className="hero">
          <div className="hero-grid">
            <div className="max-w-2xl">
              <p className="hero-kicker">Real-time experiences for a more vivid web</p>
              <h1 className="hero-title">
                3D experiences that push
                <em>the web forward</em>
              </h1>
              <p className="mt-5 max-w-lg text-sm leading-relaxed text-white/65 sm:text-base">
                A portfolio of interactive graphics on WebGPU and WebGL — 3D engines,
                D3 visualizations, and maps with Leaflet and Mapbox.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="#work" className="btn-pill btn-solid">
                  View my work →
                </Link>
                <Link href="/three/material-lab" className="btn-pill btn-ghost">
                  Open playground
                </Link>
              </div>
              <dl className="mt-10 flex flex-wrap gap-8 text-sm">
                <div>
                  <dt className="text-2xl font-semibold tracking-tight">{demoCount}+</dt>
                  <dd className="mt-1 text-[11px] uppercase tracking-[0.2em] text-white/45">Demos</dd>
                </div>
                <div>
                  <dt className="text-2xl font-semibold tracking-tight">{libraryList.length}</dt>
                  <dd className="mt-1 text-[11px] uppercase tracking-[0.2em] text-white/45">Libraries</dd>
                </div>
                <div>
                  <dt className="text-2xl font-semibold tracking-tight">∞</dt>
                  <dd className="mt-1 text-[11px] uppercase tracking-[0.2em] text-white/45">Ideas to explore</dd>
                </div>
              </dl>
            </div>
            <HudRack demos={demoCount} />
          </div>
        </section>

        <section id="demos" className="section">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="section-kicker">Featured demos</p>
              <h2 className="section-title">Play. Explore. Break things.</h2>
              <p className="mt-2 max-w-xl text-sm text-white/55">
                Interactive experiments across engines. Each demo is a playground for
                lighting, materials, data or maps.
              </p>
            </div>
            <Link href="/three" className="liquid-link">
              View all demos →
            </Link>
          </div>

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(18rem,0.85fr)]">
            <div className="grid gap-4 sm:grid-cols-2">
              {featured.map(({ libraryId, slug, demo }) => (
                <MediaCard
                  key={`${libraryId}-${slug}`}
                  href={`/${libraryId}/${slug}`}
                  title={demo.title}
                  tags={demo.tags}
                  scene={demoScene(libraryId, slug)}
                />
              ))}
            </div>

            <article className="glass-panel relative overflow-hidden p-5">
              <div className="scene-vortex pointer-events-none absolute inset-y-0 right-0 w-1/2 opacity-70" aria-hidden />
              <div className="relative">
                <p className="section-kicker">Shader playground</p>
                <h3 className="mt-2 text-2xl font-semibold tracking-tight">Create. Tweak. See it live.</h3>
                <pre className="mt-4 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 font-mono text-[11px] leading-relaxed text-cyan-100/90">
{`void main() {
  vec2 uv = vUv - 0.5;
  float d = length(uv);
  vec3 wash = mix(uFrom, uTo, tide);
  gl_FragColor = vec4(wash, 1.0);
}`}
                </pre>
                <Link href="/three/material-lab" className="btn-pill btn-cyan mt-5">
                  Run live →
                </Link>
              </div>
            </article>
          </div>
        </section>

        <section id="work" className="section pt-2">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="section-kicker">Selected work</p>
              <h2 className="section-title">From ideas to immersive realities.</h2>
              <p className="mt-2 max-w-xl text-sm text-white/55">
                Six libraries, one portfolio — the same demos where the engines overlap,
                plus the extras each stack does best.
              </p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {libraryList.map((library) => (
              <MediaCard
                key={library.id}
                href={`/${library.id}`}
                title={library.name}
                description={library.tagline}
                tags={[`${library.demos.length} demos`]}
                scene={libraryScene(library.id)}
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
