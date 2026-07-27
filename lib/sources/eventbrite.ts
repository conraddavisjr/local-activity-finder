/**
 * Eventbrite "by organizer" source.
 *
 * Eventbrite killed public event *search* in 2020, but you can still pull all
 * events for a specific organizer you name. So this is a CURATED source: list the
 * organizer ids of local orgs worth following (e.g. Austin Public Library) in
 * EVENTBRITE_ORGANIZER_IDS, and their events flow in.
 *
 * Dormant (returns nothing) until a token + at least one organizer id are set.
 */
import type { CanonicalEvent } from "@/lib/types";
import { makeEventId } from "@/lib/types";
import { SOURCE_CONFIG } from "@/lib/config";
import type { EventSource, FetchEventsParams } from "@/lib/sources/types";

const SOURCE_ID = "eventbrite";

interface EbEvent {
  id: string;
  name?: { text?: string };
  description?: { text?: string };
  url?: string;
  start?: { utc?: string };
  end?: { utc?: string };
  logo?: { url?: string } | null;
  venue?: {
    name?: string;
    address?: {
      latitude?: string;
      longitude?: string;
      city?: string;
      region?: string;
    };
  } | null;
}
interface EbResponse {
  events?: EbEvent[];
  pagination?: { has_more_items?: boolean; continuation?: string };
}

function normalize(e: EbEvent): CanonicalEvent | null {
  const startsAt = e.start?.utc;
  if (!startsAt || !e.name?.text) return null;
  const addr = e.venue?.address;

  return {
    id: makeEventId(SOURCE_ID, e.id),
    source: SOURCE_ID,
    sourceEventId: e.id,
    title: e.name.text,
    description: e.description?.text ?? null,
    imageUrl: e.logo?.url ?? null,
    startsAt, // already ISO UTC (…Z)
    endsAt: e.end?.utc ?? null,
    venueName: e.venue?.name ?? null,
    city: addr?.city ?? null,
    stateCode: addr?.region ?? null,
    lat: addr?.latitude != null ? Number(addr.latitude) : null,
    lng: addr?.longitude != null ? Number(addr.longitude) : null,
    url: e.url ?? null,
    rawPayload: e,
  };
}

async function fetchOrganizer(
  apiUrl: string,
  token: string,
  organizerId: string,
  startFrom: Date,
): Promise<CanonicalEvent[]> {
  const qs = new URLSearchParams({
    status: "live",
    order_by: "start_asc",
    expand: "venue",
    "start_date.range_start": startFrom.toISOString().replace(/\.\d{3}Z$/, "Z"),
  });
  const res = await fetch(
    `${apiUrl}/organizers/${organizerId}/events/?${qs.toString()}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `Eventbrite organizer ${organizerId} failed (${res.status}): ${body.slice(0, 200)}`,
    );
  }
  const data = (await res.json()) as EbResponse;
  return (data.events ?? [])
    .map(normalize)
    .filter((e): e is CanonicalEvent => e !== null);
}

export const eventbriteSource: EventSource = {
  id: SOURCE_ID,

  async fetchEvents(params: FetchEventsParams): Promise<CanonicalEvent[]> {
    const { apiUrl, token, organizerIds } = SOURCE_CONFIG.eventbrite;
    if (!token || organizerIds.length === 0) {
      console.warn(
        "[eventbrite] EVENTBRITE_TOKEN / EVENTBRITE_ORGANIZER_IDS not set — skipping source.",
      );
      return [];
    }

    const batches = await Promise.all(
      organizerIds.map((id) => fetchOrganizer(apiUrl, token, id, params.startFrom)),
    );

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
