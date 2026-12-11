-- ============================================================================
-- Lifafa — 0023: invite links per function
--
-- Run after 0022_template_settings.sql (it needs 0013's submit_reply and
-- event_has_ended). Paste it into the Supabase SQL editor once; it is safe to
-- run again.
--
-- WHY
--
-- Many families invite different people to different functions: the Barat or
-- the Nikah for family only, the Walima or the reception for everyone. One card
-- can now have up to three extra links, each with a label the host reads
-- ("Family", "Walima guests") and the functions it shows. A guest who opens an
-- extra link sees only those functions, and a reply sent from it records which
-- link it came through. The card's own link (events.invite_code) is untouched
-- and keeps showing every function.
--
-- WHAT THIS ADDS
--
--   events.invite_links_enabled  The admin's switch for one invitation, off for
--                                every row. Off, the dashboard shows no panel,
--                                an extra link does not open and none can be
--                                added. Only the server (service role) and the
--                                SQL editor can change it: a host's value is
--                                put back by a trigger, as 0008 does for is_paid.
--
--   invite_links                 One row per extra link. sub_event_ids names the
--                                functions it shows: 'primary' for the card's
--                                main event and the editor's 'sub-N' ids for the
--                                others (see timelineEntries in
--                                lib/cardSections.ts). The host reads and writes
--                                their own through RLS; anon has nothing.
--
--   guests.invite_link_id        The link a reply came through, null for the
--                                card's own link. NOT a foreign key, on purpose:
--                                a host who deletes a link keeps the replies sent
--                                through it, and the dashboard can still say they
--                                came from a deleted link rather than quietly
--                                counting them under the card's own link, which
--                                "on delete set null" would do. Only the two
--                                definer functions below write it, from a link
--                                they have just looked up.
--
--   event_by_link_code()         The guest read for an extra link. Service role
--                                only: it returns the whole stored card, and the
--                                server takes the hidden functions out before a
--                                byte of it reaches a browser (lib/inviteLinks.ts).
--                                Granting it to anon would hand any guest holding
--                                the Walima link the Barat as well, through
--                                PostgREST, with the public anon key.
--
--   submit_link_reply()          submit_reply for an extra link: the same checks,
--                                and the row carries the link's id.
--
--   submit_reply()               0013's function, replaced in place with one
--                                change: a reply through the card's own link
--                                clears invite_link_id, so a guest who answered
--                                on a link and later on the card's own link is
--                                counted where they last replied.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- events.invite_links_enabled, and who may change it
-- ----------------------------------------------------------------------------
alter table public.events
  add column if not exists invite_links_enabled boolean not null default false;

create or replace function public.events_guard_invite_links()
returns trigger
language plpgsql
-- Not SECURITY DEFINER: current_user has to be the caller's role (see 0008).
set search_path = public, pg_temp
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.invite_links_enabled := false;
    else
      new.invite_links_enabled := old.invite_links_enabled;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists events_guard_invite_links on public.events;

create trigger events_guard_invite_links
  before insert or update on public.events
  for each row
  execute function public.events_guard_invite_links();


-- ----------------------------------------------------------------------------
-- invite_links
-- ----------------------------------------------------------------------------
create table if not exists public.invite_links (
  id            uuid primary key default gen_random_uuid(),
  event_id      uuid not null references public.events (id) on delete cascade,

  -- The guest's credential, in the same alphabet and length as an invite code
  -- (lib/inviteCode.ts), so /i/<code> takes either.
  code          text not null unique
                check (code ~ '^[23456789abcdefghjkmnpqrstuvwxyz]{8}$'),

  -- What the host calls it. Never shown to a guest.
  label         text not null
                check (char_length(label) between 1 and 40
                       and char_length(btrim(label)) > 0),

  -- At least one function. 'primary' and up to six 'sub-N' (the editor's
  -- limit), with room to spare.
  sub_event_ids text[] not null
                check (cardinality(sub_event_ids) between 1 and 20
                       and array_position(sub_event_ids, null) is null),

  created_at    timestamptz not null default now()
);

create index if not exists invite_links_event_id_idx
  on public.invite_links (event_id);

alter table public.guests
  add column if not exists invite_link_id uuid;

create index if not exists guests_invite_link_id_idx
  on public.guests (invite_link_id)
  where invite_link_id is not null;


-- ----------------------------------------------------------------------------
-- Whether a code is already an invitation's own. A definer function, because a
-- host cannot read anybody else's events. A boolean and nothing else; signed-in
-- callers only (the trigger below runs as the host).
-- ----------------------------------------------------------------------------
create or replace function public.invite_code_in_use(p_code text)
returns boolean
language sql
security definer
stable
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.events e where e.invite_code = p_code);
$$;

revoke all on function public.invite_code_in_use(text) from public;
grant execute on function public.invite_code_in_use(text) to authenticated, service_role;


-- ----------------------------------------------------------------------------
-- The trigger on invite_links: at most three per invitation, a code that is
-- not already an invitation's own, and a host never moves a link to another
-- invitation or changes its code.
-- ----------------------------------------------------------------------------
create or replace function public.invite_links_guard()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_count integer;
begin
  if tg_op = 'UPDATE' and current_user in ('anon', 'authenticated') then
    new.event_id   := old.event_id;
    new.code       := old.code;
    new.created_at := old.created_at;
  end if;

  if tg_op = 'INSERT' then
    -- One insert at a time per invitation, so two at once cannot make four.
    perform 1 from public.events e where e.id = new.event_id for update;

    select count(*) into v_count
    from public.invite_links l
    where l.event_id = new.event_id;

    if v_count >= 3 then
      raise sqlstate 'PT403' using message = 'link_limit';
    end if;
  end if;

  if (tg_op = 'INSERT' or new.code is distinct from old.code)
     and public.invite_code_in_use(new.code) then
    raise unique_violation using message = 'invite_links code is an invite code';
  end if;

  return new;
end;
$$;

drop trigger if exists invite_links_guard on public.invite_links;

create trigger invite_links_guard
  before insert or update on public.invite_links
  for each row
  execute function public.invite_links_guard();


-- ----------------------------------------------------------------------------
-- Row level security: the host of the invitation, as for guests (0001). Adding
-- or changing a link also needs the admin's switch on.
-- ----------------------------------------------------------------------------
alter table public.invite_links enable row level security;
alter table public.invite_links force row level security;

revoke all on public.invite_links from anon;

drop policy if exists "invite_links_select_host" on public.invite_links;
create policy "invite_links_select_host"
  on public.invite_links
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.events e
      where e.id = invite_links.event_id
        and e.host_id = (select auth.uid())
    )
  );

drop policy if exists "invite_links_insert_host" on public.invite_links;
create policy "invite_links_insert_host"
  on public.invite_links
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.events e
      where e.id = invite_links.event_id
        and e.host_id = (select auth.uid())
        and e.invite_links_enabled
    )
  );

drop policy if exists "invite_links_update_host" on public.invite_links;
create policy "invite_links_update_host"
  on public.invite_links
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.events e
      where e.id = invite_links.event_id
        and e.host_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.events e
      where e.id = invite_links.event_id
        and e.host_id = (select auth.uid())
        and e.invite_links_enabled
    )
  );

drop policy if exists "invite_links_delete_host" on public.invite_links;
create policy "invite_links_delete_host"
  on public.invite_links
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.events e
      where e.id = invite_links.event_id
        and e.host_id = (select auth.uid())
    )
  );


-- ----------------------------------------------------------------------------
-- event_by_link_code(): the stored card behind an extra link
--
-- The columns event_by_invite_code() returns (0012), with the link's code in
-- place of the invitation's own, so the card's own link never leaves the
-- database through this, and the link's id and functions after them. Only
-- while the switch is on. Paid or not: the server decides who sees an unpaid
-- card, exactly as for the card's own link (lib/db/inviteEvent.ts).
-- ----------------------------------------------------------------------------
create or replace function public.event_by_link_code(p_code text)
returns table (
  id                 uuid,
  invite_code        text,
  card_config        jsonb,
  event_draft        jsonb,
  is_paid            boolean,
  cover_animation    text,
  show_weather       boolean,
  latitude           double precision,
  longitude          double precision,
  weather_theme      text,
  qr_checkin_enabled boolean,
  link_id            uuid,
  sub_event_ids      text[]
)
language sql
stable
set search_path = public, pg_temp
as $$
  select e.id, l.code, e.card_config, e.event_draft, e.is_paid,
         e.cover_animation, e.show_weather, e.latitude, e.longitude,
         e.weather_theme, e.qr_checkin_enabled,
         l.id, l.sub_event_ids
  from public.invite_links l
  join public.events e on e.id = l.event_id
  where l.code = p_code
    and e.invite_links_enabled
  limit 1;
$$;

revoke all on function public.event_by_link_code(text) from public;
revoke all on function public.event_by_link_code(text) from anon, authenticated;
grant execute on function public.event_by_link_code(text) to service_role;


-- ----------------------------------------------------------------------------
-- submit_link_reply(): a reply through an extra link
--
-- 0013's submit_reply, looking the invitation up through the link, and writing
-- the link's id with the reply. A second reply from the same phone moves it to
-- this link: a guest is counted where they last replied.
-- ----------------------------------------------------------------------------
create or replace function public.submit_link_reply(
  p_link_code          text,
  p_name               text,
  p_phone              text,
  p_rsvp               text,
  p_accompanying_count integer,
  p_message            text
)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_link_id  uuid;
  v_event_id uuid;
  v_is_paid  boolean;
  v_draft    jsonb;
  v_phone    text;
  v_message  text;
  v_token    text;
begin
  if p_rsvp not in ('accepted', 'declined', 'maybe') then
    raise exception 'invalid rsvp value';
  end if;

  if p_accompanying_count is null
     or p_accompanying_count < 0
     or p_accompanying_count > 9 then
    raise exception 'invalid accompanying count';
  end if;

  if p_name is null or length(btrim(p_name)) = 0 then
    raise exception 'name is required';
  end if;

  v_phone := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');

  if p_rsvp = 'accepted' then
    if length(v_phone) <> 10 then
      raise exception 'phone must be 10 digits for an acceptance';
    end if;
  elsif length(v_phone) = 0 then
    v_phone := null;
  elsif length(v_phone) <> 10 then
    raise exception 'phone must be 10 digits';
  end if;

  v_message := nullif(btrim(coalesce(p_message, '')), '');

  select l.id, e.id, e.is_paid, e.event_draft
    into v_link_id, v_event_id, v_is_paid, v_draft
  from public.invite_links l
  join public.events e on e.id = l.event_id
  where l.code = p_link_code
    and e.invite_links_enabled;

  if v_event_id is null then
    raise exception 'unknown invite code';
  end if;

  if not v_is_paid then
    raise sqlstate 'PT403' using message = 'This invitation is not active yet.';
  end if;

  if public.event_has_ended(v_is_paid, v_draft) then
    raise sqlstate 'PT403' using message = 'This event has ended.';
  end if;

  insert into public.guests (
    event_id, name, phone, rsvp, accompanying_count, message, responded_at,
    invite_link_id
  )
  values (
    v_event_id, btrim(p_name), v_phone, p_rsvp, p_accompanying_count, v_message, now(),
    v_link_id
  )
  on conflict (event_id, phone) do update set
    name               = excluded.name,
    rsvp               = excluded.rsvp,
    accompanying_count = excluded.accompanying_count,
    message            = excluded.message,
    responded_at       = excluded.responded_at,
    invite_link_id     = excluded.invite_link_id
  returning checkin_token into v_token;

  if p_rsvp = 'accepted' then
    return v_token;
  end if;

  return null;
end;
$$;

revoke all on function public.submit_link_reply(text, text, text, text, integer, text) from public;
grant execute on function public.submit_link_reply(text, text, text, text, integer, text) to anon, authenticated;


-- ----------------------------------------------------------------------------
-- submit_reply(): 0013's function, and a reply through the card's own link
-- clears invite_link_id
--
-- Same signature and return type, so replaced in place. The only change from
-- 0013 is the last line of the on-conflict update.
-- ----------------------------------------------------------------------------
create or replace function public.submit_reply(
  p_invite_code        text,
  p_name               text,
  p_phone              text,
  p_rsvp               text,
  p_accompanying_count integer,
  p_message            text
)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_event_id uuid;
  v_is_paid  boolean;
  v_draft    jsonb;
  v_phone    text;
  v_message  text;
  v_token    text;
begin
  if p_rsvp not in ('accepted', 'declined', 'maybe') then
    raise exception 'invalid rsvp value';
  end if;

  if p_accompanying_count is null
     or p_accompanying_count < 0
     or p_accompanying_count > 9 then
    raise exception 'invalid accompanying count';
  end if;

  if p_name is null or length(btrim(p_name)) = 0 then
    raise exception 'name is required';
  end if;

  v_phone := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');

  if p_rsvp = 'accepted' then
    if length(v_phone) <> 10 then
      raise exception 'phone must be 10 digits for an acceptance';
    end if;
  elsif length(v_phone) = 0 then
    v_phone := null;
  elsif length(v_phone) <> 10 then
    raise exception 'phone must be 10 digits';
  end if;

  v_message := nullif(btrim(coalesce(p_message, '')), '');

  select id, is_paid, event_draft into v_event_id, v_is_paid, v_draft
  from public.events
  where invite_code = p_invite_code;

  if v_event_id is null then
    raise exception 'unknown invite code';
  end if;

  -- An unpaid invitation takes no replies (0012).
  if not v_is_paid then
    raise sqlstate 'PT403' using message = 'This invitation is not active yet.';
  end if;

  -- Nor does one whose event is over.
  if public.event_has_ended(v_is_paid, v_draft) then
    raise sqlstate 'PT403' using message = 'This event has ended.';
  end if;

  insert into public.guests (
    event_id, name, phone, rsvp, accompanying_count, message, responded_at
  )
  values (
    v_event_id, btrim(p_name), v_phone, p_rsvp, p_accompanying_count, v_message, now()
  )
  on conflict (event_id, phone) do update set
    name               = excluded.name,
    rsvp               = excluded.rsvp,
    accompanying_count = excluded.accompanying_count,
    message            = excluded.message,
    responded_at       = excluded.responded_at,
    invite_link_id     = null
  returning checkin_token into v_token;

  if p_rsvp = 'accepted' then
    return v_token;
  end if;

  return null;
end;
$$;

revoke all on function public.submit_reply(text, text, text, text, integer, text) from public;
grant execute on function public.submit_reply(text, text, text, text, integer, text) to anon, authenticated;

commit;
