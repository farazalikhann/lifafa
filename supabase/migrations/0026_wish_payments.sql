-- ============================================================================
-- Lifafa — 0026: payments for birthday wishes
--
-- Run after 0025_wishes.sql. Paste it into the Supabase SQL editor once; it is
-- safe to run again.
--
-- WHY
--
-- A birthday wish costs Rs 149 (WISH_PRICE_PAISE in lib/pricing.ts) and is paid
-- for through the same Razorpay order, webhook and checks as an invitation
-- (lib/db/payments.ts, lib/db/applyPayment.ts). Its order is a row in
-- public.payments like any other, so the row has to be able to name a wish.
--
-- WHAT THIS CHANGES
--
--   payments.wish_id   The wish an order is for. Null on every invitation's
--                      row, which is every row there is today.
--   payments.event_id  May now be null, on a wish's row only: the check below
--                      says exactly one of event_id and wish_id is set.
--   A wish's row is always a Razorpay payment: there is no free or
--   complimentary path for wishes.
--
--   The host's read policy now also shows them their own wishes' payments, as
--   it shows them their own invitations'.
--
-- NO EXISTING ROW IS CHANGED. Every row today has an event_id and no wish_id,
-- so the new check holds for all of them as they are; Postgres checks that
-- when the constraint is added, and refuses the whole migration if not.
-- ============================================================================

begin;

-- on delete cascade, as event_id has it (0009): a wish that is deleted takes
-- its payment attempts with it. Nothing in the product deletes a wish yet.
alter table public.payments
  add column if not exists wish_id uuid references public.wishes (id) on delete cascade;

alter table public.payments
  alter column event_id drop not null;

alter table public.payments drop constraint if exists payments_one_subject;
alter table public.payments
  add constraint payments_one_subject check (num_nonnulls(event_id, wish_id) = 1);

alter table public.payments drop constraint if exists payments_wish_is_razorpay;
alter table public.payments
  add constraint payments_wish_is_razorpay check (wish_id is null or method = 'razorpay');

-- The wish's page asks "is a payment for this wish waiting for review", as the
-- dashboard asks it of an event (lib/db/paymentReview.ts). Partial, because
-- nearly every row is an invitation's.
create index if not exists payments_wish_id_idx
  on public.payments (wish_id)
  where wish_id is not null;


-- ----------------------------------------------------------------------------
-- SELECT: a host reads the payments for their own invitations and their own
-- wishes, and no others.
--
-- As in 0009, each subquery runs as the same role as the outer query, so
-- events_select_own (0001) and wishes_select_own (0025) decide what it can
-- find: the ownership rules stay written once, in those two migrations.
-- ----------------------------------------------------------------------------
drop policy if exists "payments_select_own" on public.payments;
create policy "payments_select_own"
  on public.payments
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.events e
      where e.id = payments.event_id
    )
    or exists (
      select 1
      from public.wishes w
      where w.id = payments.wish_id
    )
  );

-- 0014 lists the columns a host may read; the new one is added to it.
grant select (wish_id) on public.payments to authenticated;

commit;
