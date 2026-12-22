-- ============================================================================
-- Lifafa — 0027: the personal 16% offer after a sign-in
--
-- Run after 0026_wish_payments.sql. Paste it into the Supabase SQL editor
-- once; it is safe to run again.
--
-- WHY
--
-- The first time an account signs in (from the day this goes live), it is
-- given its own code: 16% off one wedding card, for one hour from that
-- sign-in, made from the person's name, e.g. RAHUL1642
-- (lib/coupons/personal.ts). It is a coupon row like any other (percent 16,
-- max_uses 1, expires_at one hour on), checked by the same rules at the price
-- preview, the order and the capture. What a coupon could not say until now
-- is whose it is.
--
-- WHAT THIS CHANGES
--
--   coupons.user_id   The one account that may use the code, or null for a
--                     code anyone may use. Null on every code that exists, so
--                     each goes on working as it did. The application refuses
--                     the code to any other account ("This code is for another
--                     account."; lib/coupons/usable.ts) and on birthday wishes.
--
--   One code per account, ever: a unique index on user_id. Two sign-ins at the
--   same moment both find no code and both try to make one; the index lets
--   exactly one of them in, and the other reads the winner's. Coupons are never
--   deleted (there is no delete in the admin), so an account's code, used or
--   ended, stays its code and none is made again.
--
--   coupon_owner_emails(): the accounts' email addresses, for the admin's
--   coupons list, which shows each personal code with its owner. Callable by
--   the server's service role only.
--
-- NO FOREIGN KEY, ON PURPOSE, as with coupons.event_id (0018). "On delete set
-- null" would turn a deleted account's code into a code for everyone. A
-- dangling id matches no account, so the code simply works for nobody.
--
-- NO EXISTING ROW IS CHANGED.
-- ============================================================================

begin;

alter table public.coupons
  add column if not exists user_id uuid;

create unique index if not exists coupons_user_id_key
  on public.coupons (user_id)
  where user_id is not null;

-- ----------------------------------------------------------------------------
-- The owners' email addresses, for the admin's coupons list. auth.users is not
-- exposed over PostgREST, so this reads it as the function's owner, for the ids
-- asked about and nothing else.
-- ----------------------------------------------------------------------------

create or replace function public.coupon_owner_emails(p_user_ids uuid[])
returns table (user_id uuid, email text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select u.id, u.email::text
  from auth.users u
  where u.id = any (p_user_ids);
$$;

revoke all on function public.coupon_owner_emails(uuid[]) from public, anon, authenticated;
grant execute on function public.coupon_owner_emails(uuid[]) to service_role;

-- coupons keeps 0010's shape: RLS forced, no policy, nothing granted to a
-- browser role. The new column changes none of that.

commit;
