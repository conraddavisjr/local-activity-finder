"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence } from "framer-motion";
import type { CanonicalEvent } from "@/lib/types";
import { EventCard, type CardStatus } from "@/components/EventCard";
import { StarSheet } from "@/components/StarSheet";

type StatusMap = Record<string, CardStatus>;
type Action = "heart" | "star" | "dislike";

const emptyStatus: CardStatus = { hearted: false, starred: false, disliked: false };

export function Feed() {
  const [events, setEvents] = useState<CanonicalEvent[]>([]);
  const [status, setStatus] = useState<StatusMap>({});
  const [interests, setInterests] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [starTarget, setStarTarget] = useState<CanonicalEvent | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  const loadFeed = useCallback(async (refresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const [feedRes, interestsRes] = await Promise.all([
        fetch(`/api/feed${refresh ? "?refresh=1" : ""}`),
        fetch("/api/interests"),
      ]);
      const feedData = await feedRes.json();
      if (!feedRes.ok) throw new Error(feedData.error ?? "Failed to load feed.");
      setEvents(feedData.events ?? []);

      const interestsData = await interestsRes.json();
      if (interestsRes.ok) setInterests(interestsData.interests ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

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

  if (loading) {
    return (
      <Centered>
        <Spinner />
        <p className="mt-4 text-sm text-neutral-400">Finding events near Leander…</p>
      </Centered>
    );
  }

  if (error) {
    return (
      <Centered>
        <p className="text-2xl">😕</p>
        <p className="mt-3 max-w-xs text-sm text-neutral-300">{error}</p>
        <button
          onClick={() => loadFeed(true)}
          className="mt-5 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-neutral-900"
        >
          Try again
        </button>
        <SettingsLink />
      </Centered>
    );
  }

  if (events.length === 0) {
    return (
      <Centered>
        <p className="text-4xl">🎉</p>
        <p className="mt-3 text-lg font-semibold">You&apos;re all caught up</p>
        <p className="mt-1 max-w-xs text-sm text-neutral-400">
          No new events near Leander right now. Check back later or pull the latest.
        </p>
        <button
          onClick={() => loadFeed(true)}
          className="mt-5 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-neutral-900"
        >
          Refresh events
        </button>
        <SettingsLink />
      </Centered>
    );
  }

  return (
    <>
      <SettingsLink floating />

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
          <button
            onClick={() => loadFeed(true)}
            className="mt-5 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-neutral-900"
          >
            Refresh events
          </button>
        </section>
      </div>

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

function SettingsLink({ floating }: { floating?: boolean }) {
  return (
    <Link
      href="/settings"
      aria-label="Settings"
      className={
        floating
          ? "fixed right-4 top-4 z-40 flex h-10 w-10 items-center justify-center rounded-full bg-black/40 text-lg backdrop-blur"
          : "mt-6 text-sm text-neutral-400 underline underline-offset-2"
      }
    >
      {floating ? "⚙️" : "Go to settings"}
    </Link>
  );
}
