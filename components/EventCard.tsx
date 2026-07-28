"use client";

import { motion } from "framer-motion";
import type { CanonicalEvent } from "@/lib/types";
import { HOME_LOCATION } from "@/lib/config";
import { distanceMiles } from "@/lib/geo";
import {
  formatDateTime,
  formatDistance,
  formatLocation,
  mapsUrl,
  truncateChars,
} from "@/lib/format";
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
  const mapLink = mapsUrl(event);

  return (
    <section className="relative h-[100dvh] w-full shrink-0 snap-start snap-always overflow-hidden">
      {/* Background image (or gradient fallback) */}
      {event.imageUrl ? (
        <>
          {/* Source artwork is usually a square or portrait flyer whose whole
              point is the text on it, so it's contained rather than cropped.
              A blurred, over-scaled copy fills the letterbox so a contained
              image never floats on empty black. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={event.imageUrl}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={event.imageUrl}
            alt=""
            className="absolute inset-0 h-full w-full object-contain"
          />
        </>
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
          {/* Address row, capped at 24 characters. These venue strings run long
              ("… > Conference Room - 1011 S. Bagdad Rd. Leander TX 78641") and
              would otherwise wrap to three lines and push the card off screen.
              The full address still goes to Google Maps and to the tooltip;
              only the label is shortened. `truncate` stays as a pixel-level
              backstop on narrow screens — it needs min-w-0 on the flex child
              or it silently refuses to shrink. */}
          {(location || distance) && (
            <div className="mt-1.5 flex items-center gap-1.5 text-sm text-neutral-200">
              {location &&
                (mapLink ? (
                  <a
                    href={mapLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`Open in Google Maps: ${location}`}
                    className="flex min-w-0 items-center gap-1 underline decoration-neutral-400 underline-offset-2 transition hover:decoration-white"
                  >
                    <MapPinIcon />
                    <span className="truncate">{truncateChars(location)}</span>
                  </a>
                ) : (
                  <span className="min-w-0 truncate">{truncateChars(location)}</span>
                ))}
              {location && distance && (
                <span className="shrink-0 text-neutral-400">·</span>
              )}
              {distance && (
                <span className="shrink-0 text-neutral-300">{distance}</span>
              )}
            </div>
          )}
          {/* Summary from the source, clamped to three lines. The "View on …"
              button below is the way to read the rest. */}
          {event.description && (
            <p className="mt-2 line-clamp-3 text-sm leading-snug text-neutral-200 [text-shadow:0_1px_6px_rgba(0,0,0,0.7)]">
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

/** Google Maps' teardrop pin, inline so it sits on the text baseline. */
function MapPinIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="h-3.5 w-3.5 shrink-0"
      fill="currentColor"
    >
      <path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z" />
    </svg>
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
