"use client";

import { useEffect, useState } from "react";
import { detectBestBackend, type GraphicsBackend } from "@/lib/gpu";

export default function BackendStatus() {
  const [backend, setBackend] = useState<GraphicsBackend | "checking">("checking");

  useEffect(() => {
    let active = true;
    detectBestBackend().then((result) => {
      if (active) setBackend(result);
    });
    return () => {
      active = false;
    };
  }, []);

  const isGpu = backend === "WebGPU";
  const dotColor =
    backend === "checking"
      ? "bg-white/40"
      : backend === "None"
        ? "bg-red-400"
        : isGpu
          ? "bg-emerald-400"
          : "bg-amber-400";

  return (
    <div
      role="status"
      aria-live="polite"
      className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-white/80"
    >
      <span aria-hidden className={`h-2 w-2 rounded-full ${dotColor}`} />
      {backend === "checking" ? (
        <>Detecting graphics backend…</>
      ) : (
        <>
          Your browser supports{" "}
          <span className="font-semibold text-white">{backend}</span>
        </>
      )}
    </div>
  );
}
