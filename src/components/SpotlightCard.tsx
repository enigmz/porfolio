"use client";

import Link from "next/link";
import { useRef, type ReactNode } from "react";

type SpotlightCardProps = {
  href: string;
  className?: string;
  children: ReactNode;
};

/**
 * A card that renders a soft radial "spotlight" plus a glowing border that
 * both follow the cursor on hover. The pointer position is written to the
 * `--mx` / `--my` CSS variables and consumed by the `.spotlight-*` layers
 * defined in globals.css.
 */
export default function SpotlightCard({
  href,
  className = "",
  children,
}: SpotlightCardProps) {
  const ref = useRef<HTMLAnchorElement>(null);

  const handlePointerMove = (event: React.PointerEvent<HTMLAnchorElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    el.style.setProperty("--my", `${event.clientY - rect.top}px`);
  };

  return (
    <Link
      ref={ref}
      href={href}
      onPointerMove={handlePointerMove}
      className={`spotlight-card ${className}`}
    >
      <span aria-hidden className="spotlight-glow" />
      <span aria-hidden className="spotlight-border" />
      <span className="relative z-10 block">{children}</span>
    </Link>
  );
}
