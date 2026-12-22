-- ============================================================================
-- Lifafa — 0028: replies to birthday wishes
--
-- Run after 0027_signin_offer.sql (it needs 0025's wishes). Paste it into the
-- Supabase SQL editor once; it is safe to run again.
--
-- WHY
--
-- A wish ends with three reactions and a reply box (FinaleScene.tsx). Until
-- now nothing was kept. From now on, on a paid /w/<code>, a reaction or a few
-- words back are saved here, listed on the maker's page (/wishes/<id>), and
-- the maker is emailed about it, at most once every 10 minutes for each wish.
--
-- WHAT THIS ADDS
--
--   wish_replies       One row per reaction tapped or message sent.
--                      reaction is one of the finale's three buttons, by key
--                      (lib/wish/replies.ts); message is up to 200 characters.
--                      At least one of the two is set. emailed_at is when the
--                      maker was emailed about this reply; null for one that
--                      came within 10 minutes of an emailed one.
--   claim_wish_reply_email(p_reply_id)
--                      True, and the reply marked emailed, when no reply of
--                      the same wish was emailed in the last 10 minutes. Takes
--                      a lock on the wish first, so two replies arriving at
--                      the same moment cannot both be told yes.
--
-- WHO CAN DO WHAT
--
--   Nobody writes from a browser. The birthday person is not signed in: their
--   reply goes through a server action (lib/wish/replyActions.ts) that checks
--   the wish is paid, holds a rate limit, and inserts with the service key.
--   anon has no grant; authenticated may only select, and RLS shows a maker
--   the replies to their own wishes and no others.
--
--   on delete cascade: a wish that is deleted takes its replies with it.
--   Nothing in the product deletes a wish yet.
-- ============================================================================

begin;

create table if not exists public.wish_replies (
  id          uuid primary key default gen_random_uuid(),
  wish_id     uuid not null references public.wishes (id) on delete cascade,
  reaction    text
              check (reaction in ('dil_khush', 'rula_diya', 'best_gift')),
  message     text
              check (char_length(message) between 1 and 200 and btrim(message) <> ''),
  emailed_at  timestamptz,
  created_at  timestamptz not null default now(),
  constraint wish_replies_something check (num_nonnulls(reaction, message) >= 1)
);

-- The maker's list (newest first) and the rate limit's count (the last hour)
-- both read one wish's replies by time.
create index if not exists wish_replies_wish_created_idx
  on public.wish_replies (wish_id, created_at desc);

-- ----------------------------------------------------------------------------
-- Row level security
-- ----------------------------------------------------------------------------

alter table public.wish_replies enable row level security;
alter table public.wish_replies force row level security;

revoke all on public.wish_replies from anon;

-- Supabase grants every new table to authenticated in full; a maker only reads.
revoke insert, update, delete, truncate, references, trigger on public.wish_replies from authenticated;
grant select on public.wish_replies to authenticated;

drop policy if exists "wish_replies_select_own" on public.wish_replies;
create policy "wish_replies_select_own"
  on public.wish_replies
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.wishes w
      where w.id = wish_replies.wish_id
        and w.host_id = (select auth.uid())
    )
  );

-- ----------------------------------------------------------------------------
-- One email per wish per 10 minutes
-- ----------------------------------------------------------------------------

create or replace function public.claim_wish_reply_email(p_reply_id uuid)
returns boolean
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_wish_id uuid;
begin
  select wish_id into v_wish_id from public.wish_replies where id = p_reply_id;

  if v_wish_id is null then
    return false;
  end if;

  -- Held until this transaction ends: a second claim for the same wish waits
  -- here, then sees the first one's emailed_at.
  perform pg_advisory_xact_lock(hashtextextended('wish_reply_email:' || v_wish_id::text, 0));

  if exists (
    select 1
    from public.wish_replies
    where wish_id = v_wish_id
      and emailed_at > now() - interval '10 minutes'
  ) then
    return false;
  end if;

  update public.wish_replies set emailed_at = now() where id = p_reply_id;

  return true;
end;
$$;

revoke all on function public.claim_wish_reply_email(uuid) from public, anon, authenticated;
grant execute on function public.claim_wish_reply_email(uuid) to service_role;

commit;
