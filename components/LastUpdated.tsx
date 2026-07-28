"use client";

import { useCallback, useEffect, useState } from "react";
import { formatRelativeTime, formatTimestamp } from "@/lib/format";

/**
 * Freshness note: when the cache was last written by a sync, plus a way to
 * force one. Answers "am I looking at stale events?" at a glance.
 */
export function LastUpdated() {
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [syncing, setSyncing] = useState(false);

  /** Reads freshness. Touches no state before its first await, so it's safe to
   *  kick off straight from a mount effect. */
  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/sources");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setLastUpdatedAt(data.lastUpdatedAt ?? null);
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);

  useEffect(() => {
    void (async () => {
      await load();
    })();
  }, [load]);

  const sync = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      await fetch("/api/sync", { method: "POST" });
      await load();
    } catch {
      setState("error");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-neutral-800 px-4 py-3">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
          Last updated
        </p>
        <p className="mt-0.5 truncate text-sm text-neutral-200">
          {state === "loading" && "Checking…"}
          {state === "error" && "Couldn't check freshness."}
          {state === "ready" &&
            (lastUpdatedAt
              ? `${formatRelativeTime(lastUpdatedAt)} · ${formatTimestamp(lastUpdatedAt)}`
              : "Never synced yet.")}
        </p>
      </div>
      <button
        onClick={sync}
        disabled={syncing}
        className="shrink-0 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-neutral-900 disabled:opacity-50"
      >
        {syncing ? "Syncing…" : "Sync now"}
      </button>
    </div>
  );
}
