/**
 * Ticketmaster Discovery API source.
 *
 * Chosen for V1 because Eventbrite removed its public event-search API in 2020
 * and never restored it. Ticketmaster's Discovery API supports the exact filters
 * V1 needs (radius, state, future-only, images, sort-by-date) with a free key.
 *
 * Known limitation: Discovery rarely returns a usable END time, so the
 * "no late-night" rule is applied elsewhere as a START-time proxy.
 */
import type { CanonicalEvent } from "@/lib/types";
import { makeEventId } from "@/lib/types";
import { SOURCE_CONFIG } from "@/lib/config";
import type { EventSource, FetchEventsParams } from "@/lib/sources/types";

const SOURCE_ID = "ticketmaster";
const PAGE_SIZE = 100; // Discovery max is 200; 100 keeps responses snappy.
const HARD_MAX = 1000; // Discovery caps deep paging at page*size <= 1000.

interface TmImage {
  url: string;
  ratio?: string;
  width?: number;
  height?: number;
}

interface TmEvent {
  id: string;
  name: string;
  url?: string;
  info?: string;
  pleaseNote?: string;
  description?: string;
  images?: TmImage[];
  dates?: {
    start?: {
      dateTime?: string;
      localDate?: string;
      localTime?: string;
    };
    end?: { dateTime?: string };
  };
  _embedded?: {
    venues?: Array<{
      name?: string;
      city?: { name?: string };
      state?: { stateCode?: string };
      location?: { latitude?: string; longitude?: string };
    }>;
  };
}

interface TmResponse {
  _embedded?: { events?: TmEvent[] };
  page?: { totalPages?: number; number?: number };
}

/** Pick the best card image: widest 16:9, else widest available, else null. */
function pickImage(images: TmImage[] = []): string | null {
  if (images.length === 0) return null;
  const byWidth = (a: TmImage, b: TmImage) => (b.width ?? 0) - (a.width ?? 0);
  const wide = images.filter((i) => i.ratio === "16_9").sort(byWidth);
  const best = (wide[0] ?? [...images].sort(byWidth)[0])?.url;
  return best ?? null;
}

/** Best-effort description from the fields Ticketmaster sometimes populates. */
function pickDescription(e: TmEvent): string | null {
  return e.description || e.info || e.pleaseNote || null;
}

/** Resolve an ISO start time, tolerating events that only expose local parts. */
function resolveStart(e: TmEvent): string | null {
  const start = e.dates?.start;
  if (!start) return null;
  if (start.dateTime) return start.dateTime;
  if (start.localDate) {
    return `${start.localDate}T${start.localTime ?? "00:00:00"}`;
  }
  return null;
}

function normalize(e: TmEvent): CanonicalEvent | null {
  const startsAt = resolveStart(e);
  if (!startsAt) return null; // no concrete start -> can't filter or schedule it

  const venue = e._embedded?.venues?.[0];
  const latStr = venue?.location?.latitude;
  const lngStr = venue?.location?.longitude;

  return {
    id: makeEventId(SOURCE_ID, e.id),
    source: SOURCE_ID,
    sourceEventId: e.id,
    title: e.name,
    description: pickDescription(e),
    imageUrl: pickImage(e.images),
    startsAt,
    endsAt: e.dates?.end?.dateTime ?? null,
    venueName: venue?.name ?? null,
    city: venue?.city?.name ?? null,
    stateCode: venue?.state?.stateCode ?? null,
    lat: latStr != null ? Number(latStr) : null,
    lng: lngStr != null ? Number(lngStr) : null,
    url: e.url ?? null,
    rawPayload: e,
  };
}

/** Format a Date as the `YYYY-MM-DDTHH:mm:ssZ` Ticketmaster expects (no ms). */
function toTmDateTime(d: Date): string {
  return d.toISOString().replace(/\.\d{3}Z$/, "Z");
}

export const ticketmasterSource: EventSource = {
  id: SOURCE_ID,

  async fetchEvents(params: FetchEventsParams): Promise<CanonicalEvent[]> {
    const { apiUrl, apiKey } = SOURCE_CONFIG.ticketmaster;
    if (!apiKey) {
      throw new Error(
        "TICKETMASTER_API_KEY is not set. Add it to .env.local (free key at developer.ticketmaster.com).",
      );
    }

    const maxResults = Math.min(params.maxResults ?? 200, HARD_MAX);
    const events: CanonicalEvent[] = [];
    const seen = new Set<string>();

    for (let page = 0; events.length < maxResults; page++) {
      const qs = new URLSearchParams({
        apikey: apiKey,
        latlong: `${params.home.lat},${params.home.lng}`,
        radius: String(params.radiusMiles),
        unit: "miles",
        stateCode: params.stateCode,
        countryCode: "US",
        startDateTime: toTmDateTime(params.startFrom),
        sort: "date,asc",
        size: String(PAGE_SIZE),
        page: String(page),
      });

      const res = await fetch(`${apiUrl}/events.json?${qs.toString()}`);
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new Error(
          `Ticketmaster request failed (${res.status}): ${body.slice(0, 300)}`,
        );
      }

      const data = (await res.json()) as TmResponse;
      const batch = data._embedded?.events ?? [];
      if (batch.length === 0) break;

      for (const raw of batch) {
        const normalized = normalize(raw);
        if (normalized && !seen.has(normalized.id)) {
          seen.add(normalized.id);
          events.push(normalized);
        }
      }

      const totalPages = data.page?.totalPages ?? 1;
      if (page + 1 >= totalPages) break;
      if ((page + 1) * PAGE_SIZE >= HARD_MAX) break;
    }

    return events.slice(0, maxResults);
  },
};
