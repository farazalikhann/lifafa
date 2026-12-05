-- ============================================================================
-- Lifafa — 0019: reviews
--
-- Run after 0018_coupon_event.sql. Paste it into the Supabase SQL editor
-- once; it is safe to run again.
--
-- One row per review written on /reviews. Written by lib/reviews/actions.ts,
-- read for the home page's Reviews section and /reviews (lib/reviews/read.ts),
-- and moderated in /admin/reviews (pin, hide, delete).
--
-- A new review is live at once: is_hidden starts false. Shown: is_hidden
-- false, pinned first (the most recently pinned first), then newest first.
--
-- ip_hash is an HMAC of the sender's address with a server secret, never the
-- address itself, and is used only to allow 2 reviews per address per day.
--
-- THE SECURITY SHAPE
--
-- RLS is enabled and FORCEd with NO policies, and every grant to anon and
-- authenticated is revoked, as for help_messages (0017). No browser can read
-- or write a row. Only the server, through lib/supabase/admin.ts (whose
-- service role bypasses RLS), touches this table.
-- ============================================================================

create table if not exists public.reviews (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 40),
  rating      smallint not null check (rating between 0 and 5),
  -- Up to 100 words, counted by the action; this only caps the length.
  body        text not null check (char_length(body) between 1 and 1200),
  is_pinned   boolean not null default false,
  pinned_at   timestamptz,
  is_hidden   boolean not null default false,
  ip_hash     text,
  created_at  timestamptz not null default now()
);

-- The public list: visible reviews, pinned first, then newest first.
create index if not exists reviews_public_order_idx
  on public.reviews (is_pinned desc, pinned_at desc nulls last, created_at desc)
  where is_hidden = false;

-- The admin list: every review, newest first.
create index if not exists reviews_created_at_idx
  on public.reviews (created_at desc);

-- The daily limit counts an address's recent reviews.
create index if not exists reviews_ip_hash_created_at_idx
  on public.reviews (ip_hash, created_at desc)
  where ip_hash is not null;

alter table public.reviews enable row level security;
alter table public.reviews force row level security;

-- No policies on purpose. Belt and braces: no client role has any grant either.
revoke all on public.reviews from anon, authenticated;
