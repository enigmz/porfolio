"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/#work", label: "Work" },
  { href: "/#demos", label: "Demos" },
  { href: "/three/material-lab", label: "Playground" },
  { href: "/#about", label: "About" },
];

export default function SiteNav() {
  const pathname = usePathname();

  return (
    <header className="site-nav">
      <Link href="/" className="site-mark" aria-label="Home">
        I
      </Link>
      <nav className="site-nav-links" aria-label="Primary">
        {LINKS.map((link) => {
          const current = link.href === "/" ? pathname === "/" : pathname === link.href;
          return (
            <Link key={link.href} href={link.href} aria-current={current ? "page" : undefined}>
              {link.label}
            </Link>
          );
        })}
      </nav>
      <div className="flex items-center gap-4">
        <p className="hidden text-right text-[10px] uppercase leading-4 tracking-[0.18em] text-white/45 md:block">
          Creative developer
          <br />
          <span className="text-white/70">3D · WebGL · WebGPU</span>
        </p>
        <Link href="/#contact" className="btn-pill btn-cyan">
          Let’s create →
        </Link>
      </div>
    </header>
  );
}
