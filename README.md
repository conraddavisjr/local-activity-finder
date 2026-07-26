# Activity Discovery

A TikTok-style vertical feed for discovering local events near Leander, TX.
Single-user V1. Next.js (App Router) + Supabase + Ticketmaster Discovery API.

## Why Ticketmaster (not Eventbrite)

Event sources are pluggable (`lib/sources/`, behind one `EventSource` interface):

- **`seed`** (default) — a local fixture of ~16 Austin-area events. No signup or
  keys; ideal for local development and verifying the app end-to-end.
- **`ticketmaster`** — Ticketmaster Discovery API (radius/state/future/images,
  free key). Chosen because Eventbrite removed its public event-search API in 2020
  and never restored it, and Meetup/Groupon lack a usable free events API.
- **`seatgeek`** — planned real source (free key at seatgeek.com/build).

Pick with `ENABLED_SOURCES` (comma-separated to blend, e.g. `seed,ticketmaster`).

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
