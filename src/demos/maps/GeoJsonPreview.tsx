"use client";

import { useEffect, useRef, useState } from "react";
import {
  geoJsonTextEquals,
  parseEditableGeoJson,
  stringifyEditableGeoJson,
  type EditableFeatureCollection,
} from "./geojson-edit";

export default function GeoJsonPreview({
  data,
  onChange,
}: {
  data: unknown;
  onChange?: (next: EditableFeatureCollection) => string | void;
}) {
  const [copied, setCopied] = useState(false);
  const [text, setText] = useState(() => stringifyEditableGeoJson(data));
  const [error, setError] = useState<string | null>(null);
  const focused = useRef(false);
  const dataRef = useRef(data);
  const textRef = useRef(text);
  const onChangeRef = useRef(onChange);
  dataRef.current = data;
  textRef.current = text;
  onChangeRef.current = onChange;

  useEffect(() => {
    const next = stringifyEditableGeoJson(data);
    if (focused.current) {
      const edited = parseEditableGeoJson(textRef.current);
      const incoming = parseEditableGeoJson(next);
      if ("error" in edited) return;
      if (
        "data" in edited &&
        "data" in incoming &&
        edited.data.features.length === incoming.data.features.length
      ) {
        return;
      }
    }
    setText((current) => (current === next ? current : next));
    setError(null);
  }, [data]);

  const applyIfValid = (value: string) => {
    const parsed = parseEditableGeoJson(value);
    if ("error" in parsed) {
      setError(parsed.error);
      return;
    }
    if (!onChangeRef.current || geoJsonTextEquals(parsed.data, dataRef.current)) {
      setError(null);
      return;
    }
    try {
      const message = onChangeRef.current(parsed.data);
      setError(message ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update map");
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      role="region"
      aria-label="GeoJSON editor"
      className="relative z-10 flex h-full min-h-0 w-[min(40rem,42vw)] shrink-0 flex-col border-l border-white/10 bg-black/85 text-white backdrop-blur"
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 pb-3 pt-[4.75rem]">
        <div>
          <h2 className="text-xs font-medium uppercase tracking-widest text-white/55">
            GeoJSON
          </h2>
          <p
            id="geojson-editor-status"
            aria-live="polite"
            className={`mt-1 text-[11px] ${error ? "text-rose-300" : "text-white/55"}`}
          >
            {error ?? "Editable · feature ids are assigned on the map"}
          </p>
        </div>
        <button
          type="button"
          onClick={copy}
          className="rounded-md border border-white/10 px-2.5 py-1 text-xs text-white/70 hover:bg-white/10"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <textarea
        value={text}
        spellCheck={false}
        aria-label="GeoJSON editor"
        aria-invalid={Boolean(error)}
        aria-describedby="geojson-editor-status"
        onFocus={() => {
          focused.current = true;
        }}
        onBlur={() => {
          focused.current = false;
          const parsed = parseEditableGeoJson(text);
          if ("data" in parsed) {
            const pretty = stringifyEditableGeoJson(parsed.data);
            setText(pretty);
            applyIfValid(pretty);
          }
        }}
        onChange={(event) => {
          const value = event.target.value;
          setText(value);
          applyIfValid(value);
        }}
        className="min-h-0 flex-1 resize-none overflow-auto overscroll-contain bg-transparent px-4 py-3 font-mono text-[13px] leading-relaxed text-white/85 outline-none"
      />
    </div>
  );
}
