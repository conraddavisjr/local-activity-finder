"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence } from "framer-motion";
import type { CanonicalEvent } from "@/lib/types";
import type { DayIndex } from "@/lib/filters";
import { EventCard, type CardStatus } from "@/components/EventCard";
import { DayFilter } from "@/components/DayFilter";
import { StarSheet } from "@/components/StarSheet";

type StatusMap = Record<string, CardStatus>;
type Action = "heart" | "star" | "dislike";

const emptyStatus: CardStatus = { hearted: false, starred: false, disliked: false };

export function Feed() {
  const [events, setEvents] = useState<CanonicalEvent[]>([]);
  const [status, setStatus] = useState<StatusMap>({});
  const [interests, setInterests] = useState<string[]>([]);
  const [days, setDays] = useState<DayIndex[]>([]);
  // `loading` is the first paint only; later reloads use `refreshing` so the
  // day chips stay on screen and tappable instead of being replaced by a spinner.
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [starTarget, setStarTarget] = useState<CanonicalEvent | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  /**
   * Fetch the feed for a given day selection. Deliberately touches no state
   * before its first await: callers own the "work started" flags, so this can
   * be kicked off from a mount effect without triggering a cascading render.
   */
  const fetchFeed = useCallback(
    async (opts: { refresh?: boolean; days: readonly DayIndex[] }) => {
      try {
        const params = new URLSearchParams();
        if (opts.refresh) params.set("refresh", "1");
        if (opts.days.length) params.set("days", [...opts.days].sort().join(","));
        const query = params.toString();

        const [feedRes, interestsRes] = await Promise.all([
          fetch(`/api/feed${query ? `?${query}` : ""}`),
          fetch("/api/interests"),
        ]);
        const feedData = await feedRes.json();
        if (!feedRes.ok) throw new Error(feedData.error ?? "Failed to load feed.");
        setEvents(feedData.events ?? []);
        setError(null);
        // A changed filter means a different list — start it from the top.
        containerRef.current?.scrollTo({ top: 0 });

        const interestsData = await interestsRes.json();
        if (interestsRes.ok) setInterests(interestsData.interests ?? []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [],
  );

  // Initial load only. `loading` already starts true, so nothing to set here.
  useEffect(() => {
    void (async () => {
      await fetchFeed({ days: [] });
    })();
  }, [fetchFeed]);

  /** Day chips changed: re-query rather than filtering the page in memory. */
  const handleDaysChange = (next: DayIndex[]) => {
    setDays(next);
    setRefreshing(true);
    void fetchFeed({ days: next });
  };

  const reload = (refresh = false) => {
    setRefreshing(true);
    void fetchFeed({ refresh, days });
  };

  const setCard = (id: string, patch: Partial<CardStatus>) =>
    setStatus((prev) => ({ ...prev, [id]: { ...emptyStatus, ...prev[id], ...patch } }));

  const post = async (
    type: Action,
    event: CanonicalEvent,
    extra?: { tags?: string[]; comment?: string },
  ) => {
    try {
      const res = await fetch("/api/interactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, event, ...extra }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Failed to save.");
      }
    } catch (err) {
      // Roll back optimistic UI on failure and surface the error briefly.
      setError(err instanceof Error ? err.message : "Failed to save.");
      setCard(event.id, emptyStatus);
    }
  };

  const advance = () =>
    containerRef.current?.scrollBy({
      top: containerRef.current.clientHeight,
      behavior: "smooth",
    });

  const handleHeart = (event: CanonicalEvent) => {
    setCard(event.id, { hearted: true, starred: false });
    void post("heart", event);
  };

  const handleStarSubmit = (tags: string[], comment: string) => {
    if (!starTarget) return;
    const event = starTarget;
    setCard(event.id, { starred: true, hearted: false });
    setStarTarget(null);
    void post("star", event, { tags, comment });
  };

  const handleDislike = (event: CanonicalEvent) => {
    setCard(event.id, { disliked: true });
    void post("dislike", event);
    // Move on to the next card, TikTok-style.
    setTimeout(advance, 180);
  };

  return (
    <>
      {/* Controls stay mounted in every state — filtering down to a day with no
          events must never strand you without a way to un-filter. */}
      {/* The bar spans the full width for its gradient, but only the buttons may
          take pointer events — otherwise it would swallow swipes across the top
          of the feed. */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-40 flex items-center justify-end gap-2 bg-gradient-to-b from-black/50 to-transparent px-3 pb-6 pt-3">
        <div className="pointer-events-auto">
          <DayFilter selected={days} onChange={handleDaysChange} busy={refreshing} />
        </div>
        <Link
          href="/settings"
          aria-label="Settings"
          className="pointer-events-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-black/45 text-base backdrop-blur"
        >
          ⚙️
        </Link>
      </div>

      {loading ? (
        <Centered>
          <Spinner />
          <p className="mt-4 text-sm text-neutral-400">Finding events near Leander…</p>
        </Centered>
      ) : error ? (
        <Centered>
          <p className="text-2xl">😕</p>
          <p className="mt-3 max-w-xs text-sm text-neutral-300">{error}</p>
          <RefreshButton onClick={() => reload(true)} busy={refreshing}>
            Try again
          </RefreshButton>
        </Centered>
      ) : events.length === 0 ? (
        <Centered>
          <p className="text-4xl">{days.length ? "📅" : "🎉"}</p>
          <p className="mt-3 text-lg font-semibold">
            {days.length ? "Nothing on those days" : "You're all caught up"}
          </p>
          <p className="mt-1 max-w-xs text-sm text-neutral-400">
            {days.length
              ? "Try selecting more days, or clear the filter to see everything."
              : "No new events near Leander right now. Check back later or pull the latest."}
          </p>
          {days.length > 0 && (
            <button
              onClick={() => handleDaysChange([])}
              className="mt-5 rounded-full border border-neutral-700 px-5 py-2.5 text-sm font-semibold text-neutral-200"
            >
              Clear day filter
            </button>
          )}
          <RefreshButton onClick={() => reload(true)} busy={refreshing}>
            Refresh events
          </RefreshButton>
        </Centered>
      ) : (
        <div
          ref={containerRef}
          className="no-scrollbar h-[100dvh] snap-y snap-mandatory overflow-y-scroll"
        >
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              status={status[event.id] ?? emptyStatus}
              onHeart={() => handleHeart(event)}
              onStar={() => setStarTarget(event)}
              onDislike={() => handleDislike(event)}
            />
          ))}

          {/* Trailing "caught up" panel after the last card. */}
          <section className="flex h-[100dvh] snap-start flex-col items-center justify-center px-8 text-center">
            <p className="text-4xl">🎉</p>
            <p className="mt-3 text-lg font-semibold">That&apos;s everything for now</p>
            {days.length > 0 && (
              <p className="mt-1 text-sm text-neutral-400">
                Showing {days.length === 1 ? "1 day" : `${days.length} days`} of the
                week.
              </p>
            )}
            <RefreshButton onClick={() => reload(true)} busy={refreshing}>
              Refresh events
            </RefreshButton>
          </section>
        </div>
      )}

      <AnimatePresence>
        {starTarget && (
          <StarSheet
            eventTitle={starTarget.title}
            suggestedTags={interests}
            onSubmit={handleStarSubmit}
            onClose={() => setStarTarget(null)}
          />
        )}
      </AnimatePresence>
    </>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-[100dvh] flex-col items-center justify-center px-8 text-center">
      {children}
    </div>
  );
}

function Spinner() {
  return (
    <div className="h-8 w-8 animate-spin rounded-full border-2 border-neutral-700 border-t-white" />
  );
}

function RefreshButton({
  onClick,
  busy,
  children,
}: {
  onClick: () => void;
  busy?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={busy}
      className="mt-5 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-neutral-900 disabled:opacity-50"
    >
      {busy ? "Loading…" : children}
    </button>
  );
}
