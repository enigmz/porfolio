"use client";

import Link from "next/link";
import { useRef } from "react";

type MediaCardProps = {
  href: string;
  title: string;
  description?: string;
  tags?: string[];
  scene: string;
  wide?: boolean;
};

export default function MediaCard({
  href,
  title,
  description,
  tags,
  scene,
  wide = false,
}: MediaCardProps) {
  const ref = useRef<HTMLAnchorElement>(null);

  const onMove = (event: React.PointerEvent<HTMLAnchorElement>) => {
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
      onPointerMove={onMove}
      className={`media-card ${wide ? "media-card-wide" : ""}`}
    >
      <span className="media-visual">
        <span className={`scene ${scene}`} />
      </span>
      <span className="media-caption">
        <span className="media-title">{title}</span>
        {description ? (
          <span className="mt-1 block line-clamp-2 text-xs text-white/60">{description}</span>
        ) : null}
        {tags && tags.length > 0 ? (
          <span className="mt-2 flex flex-wrap gap-x-2 text-[10px] uppercase tracking-[0.18em] text-white/45">
            {tags.slice(0, 3).map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </span>
        ) : null}
      </span>
    </Link>
  );
}
