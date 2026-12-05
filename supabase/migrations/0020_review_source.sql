-- ============================================================================
-- Lifafa — 0020: reviews received on WhatsApp
--
-- Safe whether or not 0019_reviews.sql has run, and safe to run again. If the
-- reviews table is not there yet, this creates it exactly as 0019 does, then
-- adds the two columns; if it is there, only the columns are added. 0019 is
-- still safe to run after this.
--
-- source: where a review came from. 'website' for one written on /reviews
-- (the default, so every review so far), 'whatsapp' for one the admin adds in
-- /admin/reviews from a WhatsApp message. A WhatsApp review has no ip_hash
-- and no daily limit, and is the only kind the admin can edit.
--
-- received_on: the day the review reached Lifafa, in India. For a WhatsApp
-- review, the day it was received, which the admin picks; for a website
-- review, the day it was posted, set by the action (and filled in below for
-- any posted before this ran). Cards show its month and year, and the public
-- list orders by it, so a WhatsApp review added late still takes its place by
-- the day it was received.
--
-- THE SECURITY SHAPE is 0019's, repeated at the end: RLS enabled and FORCEd
-- with no policies, nothing granted to anon or authenticated. Only the server
-- touches this table.
-- ============================================================================

-- As in 0019, for a database where it has not run.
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

alter table public.reviews
  add column if not exists source text not null default 'website'
    constraint reviews_source_check check (source in ('website', 'whatsapp'));

alter table public.reviews
  add column if not exists received_on date;

-- Website reviews posted before this ran: the day they were posted, in India.
update public.reviews
   set received_on = (created_at at time zone 'Asia/Kolkata')::date
 where received_on is null;

-- The public list now orders by received_on after the pins; this index
-- replaces 0019's, which ordered by created_at.
drop index if exists public.reviews_public_order_idx;

create index if not exists reviews_public_list_idx
  on public.reviews (is_pinned desc, pinned_at desc nulls last, received_on desc nulls last, created_at desc)
  where is_hidden = false;

-- 0019's other two, for a database where it has not run.
create index if not exists reviews_created_at_idx
  on public.reviews (created_at desc);

create index if not exists reviews_ip_hash_created_at_idx
  on public.reviews (ip_hash, created_at desc)
  where ip_hash is not null;

alter table public.reviews enable row level security;
alter table public.reviews force row level security;

-- No policies on purpose. Belt and braces: no client role has any grant either.
revoke all on public.reviews from anon, authenticated;
