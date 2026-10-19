export default function MapboxMissingToken() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-[#0a0a0f] px-6">
      <div className="max-w-md rounded-2xl border border-white/10 bg-white/5 p-6 text-sm text-white/80">
        <p className="text-xs font-medium uppercase tracking-widest text-sky-300">
          Mapbox token required
        </p>
        <p className="mt-3 leading-relaxed">
          Mapbox GL JS needs a public access token. Create{" "}
          <code className="rounded bg-black/40 px-1.5 py-0.5 text-xs">.env.local</code>{" "}
          in the project root with:
        </p>
        <pre className="mt-3 overflow-x-auto rounded-lg bg-black/50 p-3 text-xs text-sky-200">
          NEXT_PUBLIC_MAPBOX_TOKEN=pk.your_token_here
        </pre>
        <p className="mt-3 text-white/55">
          Get a token at{" "}
          <a
            href="https://account.mapbox.com/access-tokens/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-sky-300 underline"
          >
            account.mapbox.com
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          , then restart the dev server.
        </p>
      </div>
    </div>
  );
}
