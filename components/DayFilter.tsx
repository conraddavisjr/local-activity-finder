"use client";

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
 * Toggleable day boxes. Tapping a day adds it to the filter; tapping it again
 * removes it. Nothing selected means "every day" — there's no separate "all"
 * state to keep in sync.
 */
export function DayFilter({
  selected,
  onChange,
  busy,
}: {
  selected: readonly DayIndex[];
  onChange: (days: DayIndex[]) => void;
  /** Feed is reloading — dims the row without disabling it. */
  busy?: boolean;
}) {
  const toggle = (day: DayIndex) => {
    onChange(
      selected.includes(day)
        ? selected.filter((d) => d !== day)
        : [...selected, day],
    );
  };

  return (
    <div
      role="group"
      aria-label="Filter by day of week"
      className={`flex gap-1.5 transition-opacity ${busy ? "opacity-60" : ""}`}
    >
      {DAYS.map(({ index, short, full }) => {
        const active = selected.includes(index);
        return (
          <button
            key={index}
            onClick={() => toggle(index)}
            aria-pressed={active}
            aria-label={full}
            className={`h-9 flex-1 rounded-lg text-xs font-semibold tabular-nums backdrop-blur transition ${
              active
                ? "bg-white text-neutral-900 shadow-lg shadow-black/30"
                : "bg-black/45 text-neutral-300 hover:bg-black/60"
            }`}
          >
            {short}
          </button>
        );
      })}
    </div>
  );
}
