/**
 * iCal/RSS feed source — one reusable adapter for every local calendar feed
 * (city calendars, library, farmers markets). Adding a new local source is just
 * adding a URL to LOCAL_FEEDS in config; no new code. This is where the
 * hyper-local long-tail (toddler storytime, Parktoberfest, markets) comes from —
 * the stuff the big ticketing APIs never carry.
 */
import ical from "node-ical";
import type { CanonicalEvent } from "@/lib/types";
import { makeEventId } from "@/lib/types";
import type { EventSource, FetchEventsParams } from "@/lib/sources/types";
import { LOCAL_FEEDS, type LocalFeed } from "@/lib/config";

const SOURCE_ID = "feed";

/**
 * City "everything" calendars mix in civic meetings that aren't discoverable
 * activities. Skip the obvious ones so the feed stays about things to *do*.
 * (Tweak here if you actually want civic meetings in the feed.)
 */
const MEETING_NOISE =
  /\b(city council|council meeting|board meeting|commission meeting|work session|public hearing|regular meeting|special meeting|budget hearing|p&z|planning (and|&) zoning)\b/i;

/** A VEVENT as node-ical exposes it (typed loosely; the lib's types are partial). */
interface VEvent {
  type: string;
  uid?: string;
  summary?: string;
  description?: string;
  location?: string;
  url?: string;
  start?: Date;
  end?: Date;
  datetype?: "date" | "date-time";
  geo?: { lat?: number; lon?: number };
}

/** Strip HTML tags/entities and collapse whitespace — CivicPlus feeds embed markup
 *  in LOCATION and DESCRIPTION fields. */
function cleanText(raw?: string): string | null {
  if (!raw) return null;
  const text = raw
    .replace(/<[^>]*>/g, " ") // drop tags
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&#\d+;/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s+-\s+$/, "") // trailing " - " left after stripping
    .trim();
  return text.length ? text : null;
}

/** All-day events have no clock time; anchor them to local noon so they read as
 *  daytime and clear the late-night rule regardless of time-zone rounding. */
function resolveStart(comp: VEvent): string | null {
  if (!comp.start) return null;
  if (comp.datetype === "date") {
    const d = comp.start;
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    const day = String(d.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${day}T12:00:00-05:00`;
  }
  return comp.start.toISOString();
}

function toEvent(feed: LocalFeed, comp: VEvent): CanonicalEvent | null {
  if (comp.type !== "VEVENT" || !comp.summary || !comp.uid) return null;
  if (MEETING_NOISE.test(comp.summary)) return null; // drop civic meetings
  const startsAt = resolveStart(comp);
  if (!startsAt) return null;

  const lat = comp.geo?.lat ?? feed.defaultLat;
  const lng = comp.geo?.lon ?? feed.defaultLng;

  return {
    id: makeEventId(SOURCE_ID, `${feed.id}:${comp.uid}`),
    source: SOURCE_ID,
    sourceEventId: `${feed.id}:${comp.uid}`,
    title: cleanText(comp.summary) ?? comp.summary.trim(),
    description: cleanText(comp.description),
    imageUrl: null, // calendar feeds rarely include images; card falls back to gradient
    startsAt,
    endsAt: comp.end ? comp.end.toISOString() : null,
    venueName: cleanText(comp.location) || feed.city,
    city: feed.city,
    stateCode: "TX",
    lat,
    lng,
    url: comp.url ?? null,
    rawPayload: comp,
  };
}

async function fetchFeed(feed: LocalFeed): Promise<CanonicalEvent[]> {
  try {
    const data = await ical.async.fromURL(feed.url);
    const events: CanonicalEvent[] = [];
    for (const comp of Object.values(data) as VEvent[]) {
      const event = toEvent(feed, comp);
      if (event) events.push(event);
    }
    return events;
  } catch (err) {
    // One bad feed shouldn't sink the whole sync — log and move on.
    console.error(`[feed] failed to load ${feed.id} (${feed.url}):`, err);
    return [];
  }
}

export const feedSource: EventSource = {
  id: SOURCE_ID,

  async fetchEvents(params: FetchEventsParams): Promise<CanonicalEvent[]> {
    const batches = await Promise.all(LOCAL_FEEDS.map(fetchFeed));
    const seen = new Set<string>();
    const events: CanonicalEvent[] = [];
    for (const batch of batches) {
      for (const event of batch) {
        if (!seen.has(event.id)) {
          seen.add(event.id);
          events.push(event);
        }
      }
    }
    return events.slice(0, params.maxResults ?? events.length);
  },
};
