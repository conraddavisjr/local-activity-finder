"use client";

import { useEffect, useRef, useState } from "react";
import type { DayIndex } from "@/lib/filters";

/**
 * Monday-first day-of-week chips. Mon-first matches how people plan a week,
 * even though the underlying indexes stay JS-standard (0 = Sunday) so they line
 * up with `Date.getDay()` and the filter rules.
 */
const DAYS: Array<{ index: DayIndex; short: string; full: string }> = [
  { index: 1, short: "Mon", full: "Monday" },
  { index: 2, short: "Tue", full: "Tuesday" },
  { index: 3, short: "Wed", full: "Wednesday" },
  { index: 4, short: "Thu", full: "Thursday" },
  { index: 5, short: "Fri", full: "Friday" },
  { index: 6, short: "Sat", full: "Saturday" },
  { index: 0, short: "Sun", full: "Sunday" },
];

/**
 * Day filter collapsed behind an icon button, so the feed stays full-bleed.
 * The button carries a count badge — with the panel shut, that badge is the
 * only signal a filter is narrowing the feed, so it has to be unmissable.
 */
export function DayFilter({
  selected,
  onChange,
  busy,
}: {
  selected: readonly DayIndex[];
  onChange: (days: DayIndex[]) => void;
  /** Feed is reloading — dims the panel without disabling it. */
  busy?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  // Tapping the feed or pressing Escape dismisses the panel.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggle = (day: DayIndex) => {
    onChange(
      selected.includes(day)
        ? selected.filter((d) => d !== day)
        : [...selected, day],
    );
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label={
          selected.length
            ? `Filter by day (${selected.length} selected)`
            : "Filter by day"
        }
        aria-expanded={open}
        className={`relative flex h-9 w-9 items-center justify-center rounded-lg backdrop-blur transition ${
          selected.length || open ? "bg-white text-neutral-900" : "bg-black/45 text-white"
        }`}
      >
        <FilterIcon />
        {selected.length > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-sky-500 px-1 text-[10px] font-bold text-white">
            {selected.length}
          </span>
        )}
      </button>

      {open && (
        <div
          role="group"
          aria-label="Filter by day of week"
          className={`absolute right-0 top-11 z-50 w-60 rounded-2xl border border-white/10 bg-neutral-900/95 p-3 shadow-xl shadow-black/50 backdrop-blur transition-opacity ${
            busy ? "opacity-60" : ""
          }`}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
              Days
            </span>
            {selected.length > 0 && (
              <button
                onClick={() => onChange([])}
                className="text-xs font-medium text-sky-400 hover:text-sky-300"
              >
                Clear
              </button>
            )}
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {DAYS.map(({ index, short, full }) => {
              const active = selected.includes(index);
              return (
                <button
                  key={index}
                  onClick={() => toggle(index)}
                  aria-pressed={active}
                  aria-label={full}
                  className={`h-9 rounded-lg text-xs font-semibold transition ${
                    active
                      ? "bg-white text-neutral-900"
                      : "bg-white/10 text-neutral-300 hover:bg-white/20"
                  }`}
                >
                  {short}
                </button>
              );
            })}
          </div>

          <p className="mt-2.5 text-[11px] leading-snug text-neutral-500">
            {selected.length === 0
              ? "Showing every day."
              : `Showing ${selected.length} day${selected.length === 1 ? "" : "s"} of the week.`}
          </p>
        </div>
      )}
    </div>
  );
}

/** Funnel glyph — the conventional "filter" affordance. */
function FilterIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 5h18l-7 8v5.5l-4 2V13L3 5Z" />
    </svg>
  );
}
