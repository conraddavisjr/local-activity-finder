"use client";

import { useEffect, useState } from "react";

interface Counts {
  hearts: number;
  stars: number;
  dislikes: number;
}

/** Profile screen body: interest-tag CRUD + interaction tallies. */
export function InterestEditor() {
  const [interests, setInterests] = useState<string[]>([]);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [newTag, setNewTag] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const [iRes, sRes] = await Promise.all([
          fetch("/api/interests"),
          fetch("/api/stats"),
        ]);
        const iData = await iRes.json();
        if (iRes.ok) setInterests(iData.interests ?? []);
        const sData = await sRes.json();
        if (sRes.ok) setCounts(sData);
      } catch {
        setError("Couldn't load your profile.");
      }
    })();
  }, []);

  const addTag = async () => {
    const tag = newTag.trim().toLowerCase();
    if (!tag || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/interests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tag }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to add tag.");
      setInterests(data.interests ?? []);
      setNewTag("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add tag.");
    } finally {
      setBusy(false);
    }
  };

  const removeTag = async (tag: string) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/interests?tag=${encodeURIComponent(tag)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to remove tag.");
      setInterests(data.interests ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove tag.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-5 py-6">
      {/* Interaction tallies */}
      <section className="mb-8 grid grid-cols-3 gap-3">
        <Stat emoji="❤️" label="Liked" value={counts?.hearts} />
        <Stat emoji="⭐" label="Loved" value={counts?.stars} />
        <Stat emoji="👎" label="Not for me" value={counts?.dislikes} />
      </section>

      {/* Interest tags */}
      <section>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-400">
          Interests
        </h2>
        <p className="mt-1 text-sm text-neutral-500">
          Tune what you care about. (Used for ⭐ suggestions now; will steer
          recommendations later.)
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {interests.length === 0 && (
            <p className="text-sm text-neutral-500">No interests yet.</p>
          )}
          {interests.map((tag) => (
            <span
              key={tag}
              className="flex items-center gap-1.5 rounded-full bg-neutral-800 py-1.5 pl-3 pr-2 text-sm text-neutral-200"
            >
              {tag}
              <button
                onClick={() => removeTag(tag)}
                aria-label={`Remove ${tag}`}
                className="flex h-5 w-5 items-center justify-center rounded-full bg-neutral-700 text-xs text-neutral-300 hover:bg-neutral-600"
              >
                ✕
              </button>
            </span>
          ))}
        </div>

        <div className="mt-4 flex gap-2">
          <input
            value={newTag}
            onChange={(e) => setNewTag(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addTag()}
            placeholder="Add an interest…"
            className="min-w-0 flex-1 rounded-lg bg-neutral-800 px-3 py-2.5 text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-white/30"
          />
          <button
            onClick={addTag}
            disabled={busy || !newTag.trim()}
            className="rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-neutral-900 disabled:opacity-40"
          >
            Add
          </button>
        </div>

        {error && <p className="mt-3 text-sm text-rose-400">{error}</p>}
      </section>
    </div>
  );
}

function Stat({
  emoji,
  label,
  value,
}: {
  emoji: string;
  label: string;
  value: number | undefined;
}) {
  return (
    <div className="rounded-2xl bg-neutral-900 p-4 text-center">
      <div className="text-xl">{emoji}</div>
      <div className="mt-1 text-2xl font-bold text-white">{value ?? "—"}</div>
      <div className="text-xs text-neutral-400">{label}</div>
    </div>
  );
}
