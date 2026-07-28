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
import { fetchEventDetailsMany } from "@/lib/sources/pageDetails";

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

/** Drop bare links from a blurb, returning null if nothing readable is left. */
export function stripUrls(text: string | null): string | null {
  if (!text) return null;
  const stripped = text.replace(/https?:\/\/[^\s"'<>]+/g, "").replace(/\s+/g, " ").trim();
  return stripped.length ? stripped : null;
}

/**
 * Find the event's own page.
 *
 * CivicPlus feeds put a USELESS value in the VEVENT `URL` property — a relative
 * path back to the .ics feed itself ("/common/modules/iCalendar/..."), which
 * would resolve against our own origin and link nowhere. The real listing lives
 * in DESCRIPTION as a bare link ("https://city.gov/calendar.aspx?EID=1234").
 *
 * So: prefer a real http(s) link found in the description, then fall back to
 * the CivicPlus event-page pattern built from the feed's own origin and the
 * UID (which is the EID). Anything relative or pointing at an .ics/iCalendar
 * endpoint is rejected rather than shown as a broken link.
 */
export function resolveEventUrl(feed: LocalFeed, comp: VEvent): string | null {
  const fromDescription = comp.description?.match(/https?:\/\/[^\s"'<>]+/)?.[0];
  if (fromDescription && !isFeedUrl(fromDescription)) {
    return fromDescription.replace(/[.,)]+$/, "");
  }

  if (comp.url && /^https?:\/\//i.test(comp.url) && !isFeedUrl(comp.url)) {
    return comp.url;
  }

  if (comp.uid && /^\d+$/.test(comp.uid)) {
    try {
      return new URL(`/calendar.aspx?EID=${comp.uid}`, feed.url).toString();
    } catch {
      return null;
    }
  }
  return null;
}

/** True for links back to a calendar feed rather than a human-readable page. */
function isFeedUrl(url: string): boolean {
  return /icalendar|\.ics(\?|$)|feed=calendar/i.test(url);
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
    // Many of these descriptions are nothing but the event-page link, which now
    // has its own button on the card — strip it so the card doesn't print a
    // raw URL as its blurb.
    description: stripUrls(cleanText(comp.description)),
    imageUrl: null, // calendar feeds rarely include images; card falls back to gradient
    startsAt,
    endsAt: comp.end ? comp.end.toISOString() : null,
    venueName: cleanText(comp.location) || feed.city,
    city: feed.city,
    stateCode: "TX",
    lat,
    lng,
    url: resolveEventUrl(feed, comp),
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

    const trimmed = events.slice(0, params.maxResults ?? events.length);

    // iCal gives us no image, and CivicPlus DESCRIPTION holds only a link back
    // to the page, so read each event's own page for its artwork and write-up.
    // Done after trimming so we only scrape what we keep, and non-fatally — an
    // event with no findable image or summary just shows less.
    const details = await fetchEventDetailsMany(
      trimmed.filter((e) => e.url).map((e) => e.url as string),
    );
    for (const event of trimmed) {
      if (!event.url) continue;
      const page = details.get(event.url);
      event.imageUrl = page?.imageUrl ?? null;
      // Keep whatever the feed gave us if the page yielded nothing.
      event.description = page?.summary ?? event.description;
    }

    return trimmed;
  },
};
