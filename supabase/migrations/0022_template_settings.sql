-- ============================================================================
-- Lifafa — 0022: the gallery's order and tags, set by the admin, and the
-- paid orders the Bestseller tags are counted from
--
-- Safe to run again: the table and its seed rows are only added when they are
-- missing, and the function is replaced.
--
-- template_settings: one row per design the admin has arranged in
-- /admin/cards, by its id in templates/registry.ts (the id written into every
-- card saved with it). Server only, like reviews: read when the home page is
-- built and by /create through a cache that each admin save and each
-- successful payment empties (lib/cards/settings.ts, lib/cards/gallery.ts).
--
--   rank           its place within its group in the /create gallery (the
--                  Premium Collection, or its tradition), 1 first. Null is
--                  unranked: after the ranked ones, in the order the code
--                  lists them. The home page's Premium carousel follows the
--                  Premium order.
--   tags           the tags the admin chose: 'our_pick', 'new', 'royal',
--                  'minimal', 'floral' ("Our pick", "New", "Royal",
--                  "Minimal", "Floral").
--   hide_auto_tag  true hides the automatic Bestseller tag on this design.
--
-- No row (or no table) leaves a design where the code lists it. Without the
-- table at all the gallery is as it was before this migration.
--
-- The seed moves the "New" badges the code used to carry (on Emerald Shahi,
-- Gulab Mahal, Mulmul, Shahi Darwaza and Sheesh Mahal) into rows here, so the
-- gallery looks the same the moment this runs. Only rows that are missing are
-- added: running this again never undoes the admin's changes.
--
-- template_sales(): paid orders per design since a moment, for the automatic
-- tags. A paid order is a payments row with status 'paid', paid_at on or after
-- p_since, and an amount (what was charged, in paise) of at least
-- p_min_amount, whose invitation's host is not one of p_exclude_emails (the
-- test accounts). Counted once per invitation. The design is the one the
-- invitation is on, card_config's templateId; null for a card on Classic,
-- which stores none. Reads auth.users for the host's email, so it is security
-- definer and only the service role may run it, like admin_find_events (0014).
--
-- THE SECURITY SHAPE: RLS enabled and FORCEd with no policies, nothing granted
-- to anon or authenticated, on the table and the function. Only the server
-- touches either.
-- ============================================================================

create table if not exists public.template_settings (
  template_id    text primary key
                 check (template_id ~ '^[a-z0-9][a-z0-9-]{0,59}$'),
  rank           integer check (rank is null or rank between 1 and 999),
  tags           text[] not null default '{}'
                 check (
                   tags <@ array['our_pick', 'new', 'royal', 'minimal', 'floral']::text[]
                   and cardinality(tags) <= 5
                 ),
  hide_auto_tag  boolean not null default false,
  updated_at     timestamptz not null default now()
);

insert into public.template_settings (template_id, tags)
values
  ('emerald-shahi', array['new']),
  ('gulab-mahal',   array['new']),
  ('mulmul',        array['new']),
  ('shahi-darwaza', array['new']),
  ('sheesh-mahal',  array['new'])
on conflict (template_id) do nothing;

alter table public.template_settings enable row level security;
alter table public.template_settings force row level security;

-- No policies on purpose. Belt and braces: no client role has any grant either.
revoke all on public.template_settings from anon, authenticated;

create or replace function public.template_sales(
  p_since          timestamptz,
  p_min_amount     integer,
  p_exclude_emails text[] default '{}'
)
returns table (
  template_id  text,
  orders       bigint,
  last_paid_at timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    e.card_config ->> 'templateId',
    count(distinct p.event_id),
    max(p.paid_at)
  from public.payments p
  join public.events e on e.id = p.event_id
  left join auth.users u on u.id = e.host_id
  where p.status = 'paid'
    and p.paid_at >= p_since
    and p.amount >= p_min_amount
    and (
      u.email is null
      or not (lower(u.email::text) = any (coalesce(p_exclude_emails, '{}'::text[])))
    )
  group by 1;
$$;

revoke all on function public.template_sales(timestamptz, integer, text[]) from public, anon, authenticated;
grant execute on function public.template_sales(timestamptz, integer, text[]) to service_role;
