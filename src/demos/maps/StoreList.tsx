"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { stores, type StoreFeature } from "./stores";

const CATEGORY_DOT: Record<StoreFeature["properties"]["category"], string> = {
  flagship: "bg-amber-300",
  studio: "bg-cyan-300",
  outlet: "bg-violet-300",
};

export default function StoreList({
  selectedId,
  onSelect,
}: {
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const searchId = useId();

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return stores;
    return stores.filter((store) => {
      const { name, city, address, category } = store.properties;
      return [name, city, address, category].some((value) =>
        value.toLowerCase().includes(needle),
      );
    });
  }, [query]);

  useEffect(() => {
    if (!selectedId) return;
    document
      .querySelector(`[data-store-id="${selectedId}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [selectedId]);

  return (
    <div
      role="region"
      aria-label="Store locator"
      className="absolute left-[10px] top-36 z-10 flex max-h-[min(62vh,28rem)] w-72 flex-col overflow-hidden rounded-xl border border-white/10 bg-black/70 text-white backdrop-blur"
    >
      <div className="border-b border-white/10 px-3 py-2">
        <h2 className="text-xs font-medium uppercase tracking-widest text-white/55">Stores</h2>
        <label htmlFor={searchId} className="sr-only">
          Filter stores by city or name
        </label>
        <input
          id={searchId}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Filter city or name…"
          className="mt-2 w-full rounded-md border border-white/10 bg-black/40 px-2.5 py-1.5 text-sm text-white placeholder:text-white/45 focus:border-white/25"
        />
        <p className="sr-only" aria-live="polite">
          {filtered.length} store{filtered.length === 1 ? "" : "s"} shown
        </p>
      </div>
      <ul aria-label="Stores" className="overflow-auto py-1">
        {filtered.length === 0 ? (
          <li className="px-3 py-4 text-sm text-white/55">No stores match</li>
        ) : (
          filtered.map((store) => {
            const active = store.id === selectedId;
            return (
              <li key={store.id}>
                <button
                  type="button"
                  aria-current={active ? "true" : undefined}
                  data-store-id={store.id}
                  onClick={() => onSelect(store.id)}
                  className={`flex w-full flex-col items-start gap-0.5 px-3 py-2 text-left transition-colors ${
                    active ? "bg-white/15" : "hover:bg-white/10"
                  }`}
                >
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <span
                      aria-hidden
                      className={`inline-block h-2 w-2 rounded-full ${CATEGORY_DOT[store.properties.category]}`}
                    />
                    {store.properties.name}
                  </span>
                  <span className="pl-4 text-xs text-white/55">
                    {store.properties.city} · {store.properties.category} · {store.properties.hours}
                  </span>
                </button>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}
