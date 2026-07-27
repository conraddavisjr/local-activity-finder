/**
 * SeatGeek Platform API source (api.seatgeek.com/2/events).
 *
 * The clean, free real-API replacement for Ticketmaster: radius search via
 * lat/lon/range, future-only via datetime_utc.gte, venue coordinates + images.
 * Leans ticketed (concerts/sports/theater) — the local long-tail comes from the
 * feed source instead.
 *
 * Skips itself quietly if no client id is configured, so it can sit in
 * ENABLED_SOURCES before you've added a key.
 */
import type { CanonicalEvent } from "@/lib/types";
import { makeEventId } from "@/lib/types";
import { SOURCE_CONFIG } from "@/lib/config";
import type { EventSource, FetchEventsParams } from "@/lib/sources/types";

const SOURCE_ID = "seatgeek";
const PER_PAGE = 100;

interface SgImage {
  huge?: string;
  large?: string;
}
interface SgEvent {
  id: number;
  title: string;
  short_title?: string;
  url?: string;
  datetime_utc?: string; // "2026-08-01T19:00:00" (UTC, no zone suffix)
  performers?: Array<{ image?: string; images?: SgImage }>;
  venue?: {
    name?: string;
    city?: string;
    state?: string;
    location?: { lat?: number; lon?: number };
  };
  type?: string;
}
interface SgResponse {
  events?: SgEvent[];
  meta?: { total?: number; page?: number; per_page?: number };
}

function pickImage(e: SgEvent): string | null {
  for (const p of e.performers ?? []) {
    if (p.images?.huge) return p.images.huge;
    if (p.images?.large) return p.images.large;
    if (p.image) return p.image;
  }
  return null;
}

function normalize(e: SgEvent): CanonicalEvent | null {
  if (!e.datetime_utc) return null;
  // datetime_utc has no zone suffix; it's UTC, so make it explicit.
  const startsAt = `${e.datetime_utc}Z`;
  const loc = e.venue?.location;

  return {
    id: makeEventId(SOURCE_ID, String(e.id)),
    source: SOURCE_ID,
    sourceEventId: String(e.id),
    title: e.title,
    description: null, // SeatGeek events carry no rich description
    imageUrl: pickImage(e),
    startsAt,
    endsAt: null,
    venueName: e.venue?.name ?? null,
    city: e.venue?.city ?? null,
    stateCode: e.venue?.state ?? null,
    lat: loc?.lat ?? null,
    lng: loc?.lon ?? null,
    url: e.url ?? null,
    rawPayload: e,
  };
}

function toSgDateTime(d: Date): string {
  return d.toISOString().replace(/\.\d{3}Z$/, "");
}

export const seatgeekSource: EventSource = {
  id: SOURCE_ID,

  async fetchEvents(params: FetchEventsParams): Promise<CanonicalEvent[]> {
    const { apiUrl, clientId } = SOURCE_CONFIG.seatgeek;
    if (!clientId) {
      console.warn("[seatgeek] SEATGEEK_CLIENT_ID not set — skipping source.");
      return [];
    }

    const maxResults = params.maxResults ?? 200;
    const events: CanonicalEvent[] = [];
    const seen = new Set<string>();

    for (let page = 1; events.length < maxResults; page++) {
      const qs = new URLSearchParams({
        client_id: clientId,
        lat: String(params.home.lat),
        lon: String(params.home.lng),
        range: `${params.radiusMiles}mi`,
        "datetime_utc.gte": toSgDateTime(params.startFrom),
        sort: "datetime_utc.asc",
        per_page: String(PER_PAGE),
        page: String(page),
      });

      const res = await fetch(`${apiUrl}/events?${qs.toString()}`);
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new Error(`SeatGeek request failed (${res.status}): ${body.slice(0, 200)}`);
      }

      const data = (await res.json()) as SgResponse;
      const batch = data.events ?? [];
      if (batch.length === 0) break;

      for (const raw of batch) {
        const normalized = normalize(raw);
        if (normalized && !seen.has(normalized.id)) {
          seen.add(normalized.id);
          events.push(normalized);
        }
      }

      const total = data.meta?.total ?? 0;
      if (page * PER_PAGE >= total) break;
    }

    return events.slice(0, maxResults);
  },
};
