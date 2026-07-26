-- =============================================================================
-- Activity Discovery — V1 schema
--
-- Run this in the Supabase SQL editor (or `psql`) once per project.
--
-- Design notes (these keep the "NOT in V1" list cheap to add later):
--   * Every table carries `user_id` (text) so today's single user becomes many
--     users with real auth ids via a data migration, not a schema redesign.
--   * `events` keeps `source` + `raw_payload` so new sources (Eventbrite,
--     PredictHQ, Gmail, Calendar) and future AI analysis need no new plumbing.
--   * `interactions` / `disliked_events` store a `card_snapshot` (frozen copy of
--     what was shown) so history stays truthful even if the source edits an event.
--   * RLS is intentionally OFF for V1 (single user). See the note at the bottom
--     for turning it on when auth arrives.
-- =============================================================================

-- Tags Conrad has set on his profile. -----------------------------------------
create table if not exists public.user_interests (
  id         uuid primary key default gen_random_uuid(),
  user_id    text        not null,
  tag        text        not null,
  created_at timestamptz not null default now(),
  unique (user_id, tag)
);

-- Cached events from any source, already normalized. --------------------------
create table if not exists public.events (
  -- Canonical app id: `${source}:${source_event_id}` (e.g. "ticketmaster:G5v0Z...").
  id              text primary key,
  source          text        not null,
  source_event_id text        not null,
  title           text        not null,
  description     text,
  image_url       text,
  starts_at       timestamptz not null,
  ends_at         timestamptz,
  venue_name      text,
  city            text,
  state_code      text,
  lat             double precision,
  lng             double precision,
  url             text,
  -- Untouched upstream payload, retained for future AI/enrichment.
  raw_payload     jsonb,
  fetched_at      timestamptz not null default now(),
  unique (source, source_event_id)
);

create index if not exists events_starts_at_idx  on public.events (starts_at);
create index if not exists events_state_code_idx on public.events (state_code);

-- Positive interactions: heart (like) and star (love). ------------------------
-- One current positive interaction per user+event (star can replace heart).
create table if not exists public.interactions (
  id            uuid primary key default gen_random_uuid(),
  user_id       text        not null,
  event_id      text        not null references public.events (id),
  type          text        not null check (type in ('heart', 'star')),
  tags          text[]      not null default '{}',
  comment       text,
  card_snapshot jsonb       not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_id, event_id)
);

create index if not exists interactions_user_idx on public.interactions (user_id);

-- Thumbs-down. Separate store, and NEVER deleted (enforced in app logic). ------
-- No ON DELETE CASCADE on the FK, so an event that was disliked can't be
-- silently removed out from under a dislike.
create table if not exists public.disliked_events (
  id            uuid primary key default gen_random_uuid(),
  user_id       text        not null,
  event_id      text        not null references public.events (id),
  card_snapshot jsonb       not null,
  created_at    timestamptz not null default now(),
  unique (user_id, event_id)
);

create index if not exists disliked_events_user_idx on public.disliked_events (user_id);

-- Seed the single V1 user's default interest tags. ----------------------------
-- `on conflict do nothing` makes this safe to re-run.
insert into public.user_interests (user_id, tag)
values
  ('conrad', 'family-friendly'),
  ('conrad', 'toddlers'),
  ('conrad', 'food'),
  ('conrad', 'adventure'),
  ('conrad', 'hiking'),
  ('conrad', 'art'),
  ('conrad', 'farmers markets')
on conflict (user_id, tag) do nothing;

-- =============================================================================
-- When auth arrives (post-V1):
--   1. Backfill real auth user ids in place of 'conrad'.
--   2. `alter table ... enable row level security;` on all four tables.
--   3. Add policies like:
--        create policy "own rows" on public.interactions
--          for all using (user_id = auth.uid()::text);
-- =============================================================================
