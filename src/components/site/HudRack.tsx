"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { detectBestBackend, type GraphicsBackend } from "@/lib/gpu";

const INSPECTOR = [
  { label: "GLTF Viewer", href: "/three/gltf-viewer" },
  { label: "Material Lab", href: "/three/material-lab" },
  { label: "Wave Field", href: "/three/wave-field" },
  { label: "Bloom Nodes", href: "/three/bloom-nodes" },
];

export default function HudRack({ demos }: { demos: number }) {
  const [backend, setBackend] = useState<GraphicsBackend | "checking">("checking");
  const [fps, setFps] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    detectBestBackend().then((result) => {
      if (active) setBackend(result);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let frames = 0;
    let last = performance.now();
    let id = 0;
    const loop = (now: number) => {
      frames += 1;
      if (now - last >= 500) {
        setFps(Math.round((frames * 1000) / (now - last)));
        frames = 0;
        last = now;
      }
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <aside className="hud" aria-label="Live graphics HUD">
      <div className="hud-panel">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] uppercase tracking-[0.22em] text-white/45">Real-time renderer</p>
            <p className="mt-1 text-sm font-medium text-white">{backend === "checking" ? "Detecting…" : backend}</p>
          </div>
          <span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] uppercase tracking-[0.16em] text-cyan-200">
            Live
          </span>
        </div>
        <div className="hud-spark" aria-hidden />
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-white/60">
          <div className="flex justify-between gap-2">
            <dt>FPS</dt>
            <dd className="font-mono text-white">{fps ?? "—"}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt>Demos</dt>
            <dd className="font-mono text-white">{demos}</dd>
          </div>
        </dl>
      </div>

      <div className="hud-panel">
        <p className="text-[10px] uppercase tracking-[0.22em] text-white/45">Scene inspector</p>
        <ul className="mt-3 space-y-2">
          {INSPECTOR.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="flex items-center justify-between rounded-lg px-1 py-1 text-sm text-white/75 transition-colors hover:bg-white/5 hover:text-white"
              >
                {item.label}
                <span className="h-3.5 w-3.5 rounded-full border border-white/25" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <Link href="/three/baelo-claudia" className="hud-panel group flex items-center gap-3">
        <span className="scene-castle relative h-12 w-20 shrink-0 overflow-hidden rounded-lg" />
        <span>
          <span className="block text-sm font-medium text-white">Medieval Castle</span>
          <span className="text-[11px] text-white/50">Photogrammetry scan</span>
        </span>
      </Link>
    </aside>
  );
}
