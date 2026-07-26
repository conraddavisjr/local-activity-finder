/**
 * Seed (fixture) event source — for local verification with zero external
 * signups. It implements the same `EventSource` interface as a real provider, so
 * events flow through ingest → filters → cache → feed identically; only the
 * origin of the data differs.
 *
 * Design choices that keep verification honest:
 *   - Every venue sits within ~12 mi of Leander, so events PASS the 15-mile
 *     filter (downtown Austin is ~22 mi and would be filtered out).
 *   - Start times are generated relative to `now`, so events are always in the
 *     future and never dropped as stale.
 *   - Local hours are all before 20:00 Central, so nothing trips the late-night
 *     rule.
 *
 * Swap to a real API later by adding its own EventSource and flipping
 * ENABLED_SOURCES — this file can stay for offline/dev use.
 */
import type { CanonicalEvent } from "@/lib/types";
import { makeEventId } from "@/lib/types";
import type { EventSource, FetchEventsParams } from "@/lib/sources/types";

const SOURCE_ID = "seed";
const HOUR_MS = 60 * 60 * 1000;

interface SeedEntry {
  slug: string; // stable id suffix -> deterministic upserts
  title: string;
  description: string;
  venueName: string;
  city: string;
  lat: number;
  lng: number;
  url: string | null;
  daysFromNow: number; // >= 1 keeps it in the future
  localHour: number; // 9..19, before the 20:00 late-night cutoff
  durationHours: number;
  noImage?: boolean; // a couple left imageless to exercise the gradient fallback
}

// All coordinates are real and within ~12 mi of Leander (30.5788, -97.8531).
const ENTRIES: SeedEntry[] = [
  {
    slug: "cedar-park-farmers-market",
    title: "Cedar Park Farmers Market",
    description:
      "Local produce, honey, tacos, and live acoustic music every weekend at Lakeline Mall.",
    venueName: "Lakeline Mall (north lot)",
    city: "Cedar Park",
    lat: 30.498,
    lng: -97.818,
    url: null,
    daysFromNow: 2,
    localHour: 9,
    durationHours: 4,
  },
  {
    slug: "leander-library-toddler-storytime",
    title: "Toddler Storytime & Playgroup",
    description:
      "Songs, books, and bubbles for ages 1–3, followed by open play. Free; no registration.",
    venueName: "Leander Public Library",
    city: "Leander",
    lat: 30.573,
    lng: -97.86,
    url: null,
    daysFromNow: 1,
    localHour: 10,
    durationHours: 1,
  },
  {
    slug: "brushy-creek-group-hike",
    title: "Brushy Creek Trail Group Hike",
    description:
      "A relaxed 3-mile out-and-back along the creek with a friendly local hiking crew. All paces welcome.",
    venueName: "Brushy Creek Lake Park",
    city: "Cedar Park",
    lat: 30.5127,
    lng: -97.7859,
    url: null,
    daysFromNow: 3,
    localHour: 8 + 1, // 9am
    durationHours: 2,
  },
  {
    slug: "old-town-food-truck-friday",
    title: "Food Truck Friday",
    description:
      "A dozen rotating trucks — smash burgers, birria, vegan bowls, and shaved ice — in the heart of Old Town.",
    venueName: "Old Town Leander",
    city: "Leander",
    lat: 30.5788,
    lng: -97.856,
    url: null,
    daysFromNow: 4,
    localHour: 17,
    durationHours: 3,
  },
  {
    slug: "cedar-park-art-walk",
    title: "Bell District Art Walk",
    description:
      "Stroll open studios and pop-up galleries from Cedar Park makers, with wine and live painting.",
    venueName: "Bell District",
    city: "Cedar Park",
    lat: 30.5052,
    lng: -97.8203,
    url: null,
    daysFromNow: 6,
    localHour: 18,
    durationHours: 2,
  },
  {
    slug: "family-movie-in-the-park",
    title: "Family Movie Night in the Park",
    description:
      "Bring a blanket for a family-friendly outdoor screening. Food trucks and a bounce house on site.",
    venueName: "Benbrook Ranch Park",
    city: "Leander",
    lat: 30.568,
    lng: -97.833,
    url: null,
    daysFromNow: 5,
    localHour: 19,
    durationHours: 2,
  },
  {
    slug: "lago-vista-makers-market",
    title: "Lago Vista Farmers & Makers Market",
    description:
      "Handmade goods, baked treats, and lakeside food vendors with hill-country views.",
    venueName: "Lago Vista Community Center",
    city: "Lago Vista",
    lat: 30.4574,
    lng: -97.9889,
    url: null,
    daysFromNow: 9,
    localHour: 10,
    durationHours: 4,
    noImage: true,
  },
  {
    slug: "kids-nature-discovery-day",
    title: "Kids' Nature Discovery Day",
    description:
      "Pond-dipping, bug hunts, and a junior-ranger scavenger hunt for toddlers and little kids.",
    venueName: "Devine Lake Park",
    city: "Leander",
    lat: 30.586,
    lng: -97.883,
    url: null,
    daysFromNow: 7,
    localHour: 9,
    durationHours: 3,
  },
  {
    slug: "taco-tequila-fest",
    title: "Taco & Tequila Afternoon Fest",
    description:
      "Sample tacos from 20+ local kitchens, plus margarita flights and a lucha libre show.",
    venueName: "Old Settlers Park (west)",
    city: "Round Rock",
    lat: 30.52,
    lng: -97.73,
    url: null,
    daysFromNow: 12,
    localHour: 14,
    durationHours: 4,
  },
  {
    slug: "sunrise-yoga-trail-walk",
    title: "Sunrise Yoga & Trail Walk",
    description:
      "Gentle riverside flow followed by a mindful walk. Mats provided; beginners encouraged.",
    venueName: "Brushy Creek Regional Trail",
    city: "Cedar Park",
    lat: 30.515,
    lng: -97.79,
    url: null,
    daysFromNow: 8,
    localHour: 9,
    durationHours: 2,
  },
  {
    slug: "local-makers-craft-fair",
    title: "Local Makers Craft Fair",
    description:
      "Ceramics, prints, candles, and jewelry from 40+ Central Texas artists under one roof.",
    venueName: "Cedar Park Recreation Center",
    city: "Cedar Park",
    lat: 30.509,
    lng: -97.825,
    url: null,
    daysFromNow: 14,
    localHour: 11,
    durationHours: 5,
  },
  {
    slug: "splash-pad-playdate",
    title: "Splash Pad Playdate",
    description:
      "A casual morning meetup for parents and toddlers at the shaded splash pad. Snacks welcome.",
    venueName: "Elizabeth Milburn Park",
    city: "Cedar Park",
    lat: 30.5,
    lng: -97.825,
    url: null,
    daysFromNow: 6,
    localHour: 10,
    durationHours: 2,
  },
  {
    slug: "jonestown-bbq-cookoff",
    title: "Jonestown Lakeside BBQ Cookoff",
    description:
      "Backyard pitmasters compete for the golden tongs. Tasting tickets, live band, and lake views.",
    venueName: "Jones Brothers Park",
    city: "Jonestown",
    lat: 30.4915,
    lng: -97.92,
    url: null,
    daysFromNow: 16,
    localHour: 12,
    durationHours: 4,
    noImage: true,
  },
  {
    slug: "watercolor-workshop",
    title: "Beginner Watercolor Workshop",
    description:
      "A relaxed 2-hour class painting hill-country wildflowers. All supplies included.",
    venueName: "Leander Art Studio",
    city: "Leander",
    lat: 30.575,
    lng: -97.85,
    url: null,
    daysFromNow: 10,
    localHour: 18,
    durationHours: 2,
  },
  {
    slug: "farm-to-table-dinner",
    title: "Farm-to-Table Early Dinner",
    description:
      "A five-course seasonal menu sourced from Williamson County farms, served family-style.",
    venueName: "Anderson Mill Garden",
    city: "Austin",
    lat: 30.46,
    lng: -97.81,
    url: null,
    daysFromNow: 18,
    localHour: 17,
    durationHours: 2,
  },
  {
    slug: "trailhead-mountain-bike-clinic",
    title: "Trailhead Mountain Bike Clinic",
    description:
      "Learn cornering and climbing basics on beginner-friendly singletrack. Bikes available to borrow.",
    venueName: "Brushy Creek Sports Park",
    city: "Cedar Park",
    lat: 30.5135,
    lng: -97.782,
    url: null,
    daysFromNow: 21,
    localHour: 9,
    durationHours: 3,
  },
];

/** Build an ISO start string at a given Central wall-clock time, N days out. */
function buildStart(daysFromNow: number, localHour: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hh = String(localHour).padStart(2, "0");
  // -05:00 = US Central Daylight Time (see file header for the winter caveat).
  return `${y}-${m}-${day}T${hh}:00:00-05:00`;
}

function imageFor(entry: SeedEntry): string | null {
  if (entry.noImage) return null;
  // Picsum gives a stable, always-loading photo per seed — reliability over
  // literal relevance for a verification fixture.
  return `https://picsum.photos/seed/${SOURCE_ID}-${entry.slug}/900/1600`;
}

function toEvent(entry: SeedEntry): CanonicalEvent {
  const startsAt = buildStart(entry.daysFromNow, entry.localHour);
  const endsAt = new Date(
    new Date(startsAt).getTime() + entry.durationHours * HOUR_MS,
  ).toISOString();

  return {
    id: makeEventId(SOURCE_ID, entry.slug),
    source: SOURCE_ID,
    sourceEventId: entry.slug,
    title: entry.title,
    description: entry.description,
    imageUrl: imageFor(entry),
    startsAt,
    endsAt,
    venueName: entry.venueName,
    city: entry.city,
    stateCode: "TX",
    lat: entry.lat,
    lng: entry.lng,
    url: entry.url,
    rawPayload: entry,
  };
}

export const seedSource: EventSource = {
  id: SOURCE_ID,

  async fetchEvents(params: FetchEventsParams): Promise<CanonicalEvent[]> {
    // The fixture is pre-curated to pass the rules; params are honored only for
    // the result cap. The real filters still run on top in the ingest layer.
    const events = ENTRIES.map(toEvent);
    return events.slice(0, params.maxResults ?? events.length);
  },
};
