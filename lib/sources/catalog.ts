/**
 * Human-facing description of every source, kept as PURE DATA with no imports.
 *
 * This is deliberately separate from the registry in `sources/index.ts`: that
 * module pulls in adapters that require Node-only libraries (node-ical), so it
 * can never be imported from a client component. The catalog can — it's what
 * lets the event card say "View on SeatGeek" and the settings screen list every
 * provider without dragging the server code along.
 *
 * Keep an entry here for every source registered in `sources/index.ts`.
 */

export interface SourceInfo {
  /** Matches `EventSource.id` and the `source` column on events. */
  id: string;
  /** Display name, e.g. "SeatGeek". */
  label: string;
  /** One line on what this source contributes to the feed. */
  description: string;
  /** Where the data comes from, for the "learn more" link. Null for local data. */
  homepage: string | null;
  /** What has to be configured for the source to return anything. */
  requires: string | null;
}

export const SOURCE_CATALOG: SourceInfo[] = [
  {
    id: "seed",
    label: "Built-in samples",
    description:
      "Hand-written local fixtures so the feed works with zero API keys. Not real listings — these have no source page to link to.",
    homepage: null,
    requires: null,
  },
  {
    id: "feed",
    label: "Local city calendars",
    description:
      "iCal feeds from nearby city websites. This is where the hyper-local long tail comes from — storytimes, markets, park events.",
    homepage: null,
    requires: null,
  },
  {
    id: "seatgeek",
    label: "SeatGeek",
    description:
      "Ticketed concerts, sports, and theater within the search radius, via the SeatGeek Platform API.",
    homepage: "https://seatgeek.com",
    requires: "SEATGEEK_CLIENT_ID",
  },
  {
    id: "eventbrite",
    label: "Eventbrite",
    description:
      "Events from specific organizers you follow. Eventbrite removed public search, so this source is curated by organizer id.",
    homepage: "https://www.eventbrite.com",
    requires: "EVENTBRITE_TOKEN + EVENTBRITE_ORGANIZER_IDS",
  },
  {
    id: "ticketmaster",
    label: "Ticketmaster",
    description:
      "Large-venue ticketed events from the Ticketmaster Discovery API.",
    homepage: "https://www.ticketmaster.com",
    requires: "TICKETMASTER_API_KEY",
  },
];

const BY_ID = new Map(SOURCE_CATALOG.map((s) => [s.id, s]));

/** Look up a source's display info, or undefined for an unknown id. */
export function getSourceInfo(id: string): SourceInfo | undefined {
  return BY_ID.get(id);
}

/** Display name for a source id, falling back to the raw id if unregistered. */
export function sourceLabel(id: string): string {
  return BY_ID.get(id)?.label ?? id;
}
