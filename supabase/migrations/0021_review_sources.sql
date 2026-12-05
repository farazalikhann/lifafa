-- ============================================================================
-- Lifafa — 0021: reviews received in person or on a phone call, and whether
-- a card says where a review came from
--
-- Run after 0020_review_source.sql. Safe to run again.
--
-- source: two more kinds the admin can add in /admin/reviews, 'in_person'
-- and 'phone', beside 'whatsapp'. The three are the admin's: no ip_hash, no
-- daily limit, and the only reviews the admin can edit. 'website' stays for
-- one written on /reviews. The check is dropped and made again with all four.
--
-- show_source: whether a public card carries the small tag saying where the
-- review came from ("Shared on WhatsApp", "Shared in person", "Shared on a
-- call"). On by default, so every review so far keeps its tag; the admin can
-- turn it off for any review they add. A website review never has a tag.
--
-- Before this runs the site keeps working: reviews are read with every
-- column there is, a missing show_source reads as on, and the admin is told
-- to run this first if they choose In person or Phone call or turn the tag
-- off.
--
-- THE SECURITY SHAPE is 0019's, repeated at the end: RLS enabled and FORCEd
-- with no policies, nothing granted to anon or authenticated. Only the server
-- touches this table.
-- ============================================================================

do $$
begin
  if not exists (
    select 1
      from information_schema.columns
     where table_schema = 'public'
       and table_name = 'reviews'
       and column_name = 'source'
  ) then
    raise exception 'Run 0020_review_source.sql first (it also creates the reviews table if 0019 has not run).';
  end if;
end
$$;

alter table public.reviews
  drop constraint if exists reviews_source_check,
  add constraint reviews_source_check
    check (source in ('website', 'whatsapp', 'in_person', 'phone'));

alter table public.reviews
  add column if not exists show_source boolean not null default true;

alter table public.reviews enable row level security;
alter table public.reviews force row level security;

-- No policies on purpose. Belt and braces: no client role has any grant either.
revoke all on public.reviews from anon, authenticated;
