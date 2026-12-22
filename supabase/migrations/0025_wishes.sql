-- ============================================================================
-- Lifafa — 0025: birthday wishes
--
-- Run after 0024_template_bgm.sql (it needs 0001's set_updated_at). Paste it
-- into the Supabase SQL editor once; it is safe to run again.
--
-- WHY
--
-- Lifafa's second category: one person makes an animated birthday wish
-- (/wishes/create) and sends one private link, /w/<code>, to the birthday
-- person. This is where a saved wish lives.
--
-- WHAT THIS ADDS
--
--   wishes            One row per wish. data is the wish as the editor made it
--                     (lib/wish/stored.ts: names, age, date, look, music,
--                     reasons, the letter, and each photo's place in the
--                     private wish-photos bucket, never the picture itself).
--                     birthday_date copies data's date, for the reminders and
--                     the reports that will want it without opening the JSON.
--                     code is the birthday person's credential, in the invite
--                     code's alphabet and length (lib/inviteCode.ts): /w/<code>.
--
-- WHO CAN DO WHAT
--
--   The maker reads, adds and changes their own wishes through RLS. Nobody
--   else reads the table at all: anon has no grant, and an authenticated user
--   sees only rows whose host_id is their own. /w/<code> is read on the server
--   with the service key (app/w/[code]/page.tsx), which decides there whether
--   to show it: the owner always, anyone else only once it is paid.
--
--   is_paid and payment_id are the payment path's alone, as 0008 has it for
--   events: a maker's own insert starts unpaid, and their updates can never
--   change either, nor move a wish to another account, nor change its code.
--   The service role (the payment webhook, step 52) and the SQL editor are
--   untouched by the trigger.
--
--   No delete policy yet: nothing in the product deletes a wish.
-- ============================================================================

begin;

create table if not exists public.wishes (
  id            uuid primary key default gen_random_uuid(),
  host_id       uuid not null references auth.users (id) on delete cascade,
  code          text not null unique
                check (code ~ '^[23456789abcdefghjkmnpqrstuvwxyz]{8}$'),
  -- The editor's limits keep a wish to a few kilobytes; this stops anything
  -- else from using the table as storage.
  data          jsonb not null
                check (jsonb_typeof(data) = 'object' and octet_length(data::text) < 32768),
  birthday_date date,
  is_paid       boolean not null default false,
  payment_id    text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists wishes_host_id_idx on public.wishes (host_id);

drop trigger if exists wishes_set_updated_at on public.wishes;

create trigger wishes_set_updated_at
  before update on public.wishes
  for each row
  execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- The columns a maker may never set
-- ----------------------------------------------------------------------------

create or replace function public.wishes_guard()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      -- A wish that did not exist a moment ago cannot have been paid for.
      new.is_paid    := false;
      new.payment_id := null;
    else
      new.is_paid    := old.is_paid;
      new.payment_id := old.payment_id;
      new.host_id    := old.host_id;
      new.code       := old.code;
      new.created_at := old.created_at;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists wishes_guard on public.wishes;

create trigger wishes_guard
  before insert or update on public.wishes
  for each row
  execute function public.wishes_guard();

-- ----------------------------------------------------------------------------
-- Row level security
-- ----------------------------------------------------------------------------

alter table public.wishes enable row level security;
alter table public.wishes force row level security;

revoke all on public.wishes from anon;

-- A maker reads, adds and changes their own wishes, and nothing more. Supabase
-- grants every new table to authenticated in full, TRUNCATE included, which
-- RLS does not cover; DELETE has no policy, and is taken away as well.
revoke truncate, references, trigger, delete on public.wishes from authenticated;

drop policy if exists "wishes_select_own" on public.wishes;
create policy "wishes_select_own"
  on public.wishes
  for select
  to authenticated
  using ((select auth.uid()) = host_id);

-- Protects against a maker planting a wish in another account.
drop policy if exists "wishes_insert_own" on public.wishes;
create policy "wishes_insert_own"
  on public.wishes
  for insert
  to authenticated
  with check ((select auth.uid()) = host_id);

drop policy if exists "wishes_update_own" on public.wishes;
create policy "wishes_update_own"
  on public.wishes
  for update
  to authenticated
  using ((select auth.uid()) = host_id)
  with check ((select auth.uid()) = host_id);

commit;
