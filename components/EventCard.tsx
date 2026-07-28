"use client";

import { motion } from "framer-motion";
import type { CanonicalEvent } from "@/lib/types";
import { HOME_LOCATION } from "@/lib/config";
import { distanceMiles } from "@/lib/geo";
import { formatDateTime, formatDistance, formatLocation } from "@/lib/format";
import { sourceLabel } from "@/lib/sources/catalog";

export interface CardStatus {
  hearted: boolean;
  starred: boolean;
  disliked: boolean;
}

/** A single full-screen, TikTok-style event card. Pure presentation. */
export function EventCard({
  event,
  status,
  onHeart,
  onStar,
  onDislike,
}: {
  event: CanonicalEvent;
  status: CardStatus;
  onHeart: () => void;
  onStar: () => void;
  onDislike: () => void;
}) {
  const distance =
    event.lat != null && event.lng != null
      ? formatDistance(distanceMiles(HOME_LOCATION, { lat: event.lat, lng: event.lng }))
      : null;
  const location = formatLocation(event.venueName, event.city);

  return (
    <section className="relative h-[100dvh] w-full shrink-0 snap-start snap-always overflow-hidden">
      {/* Background image (or gradient fallback) */}
      {event.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={event.imageUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-900 via-neutral-900 to-black" />
      )}

      {/* Legibility overlays */}
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-black/20" />
      <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/60 to-transparent" />

      {/* Info block, bottom-left */}
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5 pb-10">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-amber-300">
            {formatDateTime(event.startsAt)}
          </p>
          <h1 className="mt-1 text-2xl font-bold leading-tight text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.6)]">
            {event.title}
          </h1>
          {(location || distance) && (
            <p className="mt-1.5 text-sm text-neutral-200">
              {location}
              {location && distance ? "  ·  " : ""}
              {distance}
            </p>
          )}
          {event.description && (
            <p className="mt-2 line-clamp-3 text-sm leading-snug text-neutral-300">
              {event.description}
            </p>
          )}
          {/* Where this came from, and a way to go read the original listing. */}
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {event.url ? (
              <a
                href={event.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-sm font-medium text-white backdrop-blur transition hover:bg-white/25"
              >
                View on {sourceLabel(event.source)} ↗
              </a>
            ) : (
              <span className="inline-flex items-center rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-neutral-300 backdrop-blur">
                {sourceLabel(event.source)} · no listing page
              </span>
            )}
          </div>
        </div>

        {/* Action rail, bottom-right */}
        <div className="flex flex-col items-center gap-4">
          <ActionButton
            label="Like"
            emoji="❤️"
            active={status.hearted}
            activeClass="bg-rose-500/90"
            onClick={onHeart}
          />
          <ActionButton
            label="Love"
            emoji="⭐"
            active={status.starred}
            activeClass="bg-amber-400/90"
            onClick={onStar}
          />
          <ActionButton
            label="Nope"
            emoji="👎"
            active={status.disliked}
            activeClass="bg-neutral-500/90"
            onClick={onDislike}
          />
        </div>
      </div>
    </section>
  );
}

function ActionButton({
  label,
  emoji,
  active,
  activeClass,
  onClick,
}: {
  label: string;
  emoji: string;
  active: boolean;
  activeClass: string;
  onClick: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-1">
      <motion.button
        whileTap={{ scale: 0.8 }}
        onClick={onClick}
        aria-label={label}
        aria-pressed={active}
        className={`flex h-14 w-14 items-center justify-center rounded-full text-2xl backdrop-blur transition ${
          active ? activeClass : "bg-white/15"
        }`}
      >
        {emoji}
      </motion.button>
      <span className="text-xs font-medium text-neutral-200">{label}</span>
    </div>
  );
}
