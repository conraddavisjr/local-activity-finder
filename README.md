# Activity Discovery

A TikTok-style vertical feed for discovering local events near Leander, TX.
Single-user. Next.js (App Router) + Supabase, with pluggable event sources.

## Event sources

Sources are pluggable behind one `EventSource` interface (`lib/sources/`). Enable
any blend via `ENABLED_SOURCES` (comma-separated), e.g. `seed,feed,seatgeek`:

| id | Keys? | What it is |
|---|---|---|
| **`seed`** | none | Local fixture of ~16 Austin-area events; great for offline/dev. |
| **`feed`** | none | Local iCal calendars (Cedar Park, Leander) via `LOCAL_FEEDS`. The hyper-local long-tail; adding a feed = adding a URL. Civic meetings are filtered out. |
| **`seatgeek`** | free `SEATGEEK_CLIENT_ID` | SeatGeek API — concerts/sports/theater with coords + images. |
| **`eventbrite`** | `EVENTBRITE_TOKEN` + `EVENTBRITE_ORGANIZER_IDS` | Curated organizers only (Eventbrite killed public search in 2020). |
| **`ticketmaster`** | free `TICKETMASTER_API_KEY` | Ticketmaster Discovery API. |

Keyed sources sit dormant (contribute nothing) until configured, so it's safe to
list them before adding keys. Sources are fetched in parallel and failures are
isolated — one down feed or missing key never sinks a sync.

**Dropped after vetting:** Austin Open Data / Socrata (convention-center-only,
downtown = outside the 15-mi radius, no coordinates), Meetup (paid), Groupon
(no events API).

## Routine syncing

`/api/feed` auto-syncs when the cache is empty. In production, **Vercel Cron**
(`vercel.json`) also hits `/api/cron/sync` daily to pull fresh events; secure it
by setting `CRON_SECRET`. Trigger manually with `POST /api/sync`.

## Setup

Requires **Node 20.9+** (`.nvmrc` pins 20.20.2; run `nvm use`).

1. **Install**
   ```bash
   npm install
   ```

2. **Supabase** — create a project at https://supabase.com, then in the SQL
   editor run [`supabase/schema.sql`](./supabase/schema.sql). Grab the project
   URL and anon key from *Project Settings → API*.

3. **Env** — copy the template and fill it in:
   ```bash
   cp .env.example .env.local
   ```
   Set `SUPABASE_URL` and `SUPABASE_ANON_KEY`. Leave `ENABLED_SOURCES=seed` to run
   with the local fixture — no event-API key needed. (To use a real source, set
   `ENABLED_SOURCES=ticketmaster` and add `TICKETMASTER_API_KEY`.)

4. **Run**
   ```bash
   npm run dev
   ```

## How it fits together

```
Browser feed ──► /api/feed ──► lib/db (Supabase)  ← cached events
                     │  auto-syncs when empty
                     └──► lib/ingest ──► lib/sources/* ──► seed | ticketmaster | …
                                  └──► lib/filters (TX / 15mi / future / not-late)
```

- `lib/config.ts` — all V1 rules and env-driven source config in one place.
- `lib/filters.ts` — the content rules as pure, testable functions.
- `lib/db.ts` — the only module that talks to Supabase.
- `LOCAL_USER_ID`, `source`, `raw_payload`, and `card_snapshot` are threaded
  through now so auth, extra sources, and AI analysis are additive later.

## API routes

| Route | Method | Purpose |
|---|---|---|
| `/api/feed` | GET | Unreviewed, filtered events (auto-syncs when empty) |
| `/api/sync` | POST | Force a pull from sources into the cache |
| `/api/interactions` | POST | Record heart / star / dislike |
| `/api/interests` | GET/POST/DELETE | Manage interest tags |
# local-activity-finder
