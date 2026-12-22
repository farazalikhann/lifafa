"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { createRazorpayClient } from "@/lib/razorpay/client";
import { INVITATION_CURRENCY } from "@/lib/razorpay/pricing";
import { getTemplate, templatePricePaise } from "@/templates/registry";
import type { TemplateConfig } from "@/templates/types";
import { razorpayKeyId } from "@/lib/razorpay/keys";
import {
  couponRefusalMessage,
  findUsableCoupon,
  normaliseCouponCode,
} from "@/lib/coupons/lookup";
import {
  RAZORPAY_MINIMUM_PAISE,
  quoteWithCoupon,
  type CouponQuote,
} from "@/lib/coupons/quote";
import { isTestPrice } from "@/lib/checkoutPrice";
import { accountMayPayTestPrice } from "@/lib/testPriceAccess";
import { eventEndDate } from "@/lib/eventLock";
import { reviewState, wishReviewState } from "@/lib/db/paymentReview";
import { PAYMENT_UNDER_REVIEW_MESSAGE, WISH_UNDER_REVIEW_MESSAGE } from "@/lib/paymentReview";
import { WISH_PRICE_PAISE } from "@/lib/pricing";
import { dbFailure, dbSuccess, postgresError, type DbResult } from "@/lib/db/result";
import type { PaymentInsert } from "@/types/database";

/**
 * Every read and write of public.payments, and the one place an order is made.
 *
 * TWO CLIENTS, AND WHICH ONE IS USED IS THE WHOLE SECURITY ARGUMENT.
 *
 * lib/supabase/server.ts carries the host's session cookie, so auth.uid()
 * resolves inside the RLS policies and the database decides whose rows these
 * are. That is what checks ownership below.
 *
 * lib/supabase/admin.ts holds service_role and bypasses RLS entirely. It is
 * needed here because 0009 grants NO insert or update policy to anyone: a
 * payment row cannot be written by a host's session however the request is
 * shaped, which is precisely the property asked for. So the server writes it —
 * and every use of the admin client in this file happens strictly AFTER the
 * host's own session has been asked who they are and whether the event is
 * theirs. Reversing that order would be handing out a key that skips RLS to a
 * caller nobody has identified.
 *
 * The same split governs events.is_paid, for a different reason: 0008's trigger
 * silently discards any write to it from anon or authenticated, so the
 * webhook's update genuinely cannot be done any other way.
 *
 * THE WEBHOOK'S OWN WRITE IS NOT IN THIS FILE. It is in lib/db/applyPayment.ts,
 * a plain module, because every export of a "use server" module becomes an
 * endpoint anyone can call — and "publish this invitation" is the one function
 * in the codebase that must not be one. See the note at the top of that file.
 */

/**
 * The two ways a write naming a column the database does not have comes back.
 *
 * Postgres raises 42703 itself; PostgREST answers PGRST204 when the column is
 * absent from the schema cache it validates writes against, which is what an
 * insert usually hits first. The same pair lib/db/events.ts watches for.
 */
const UNDEFINED_COLUMN = "42703";
const SCHEMA_CACHE_MISS = "PGRST204";

/** Whether this failure is "0010 has not been applied yet" and nothing else. */
function missingCouponColumns(cause: unknown): boolean {
  const pg = postgresError(cause);

  if (pg === null) {
    return false;
  }

  if (pg.code !== UNDEFINED_COLUMN && pg.code !== SCHEMA_CACHE_MISS) {
    return false;
  }

  return (
    pg.message.includes("coupon_code") || pg.message.includes("discount_amount")
  );
}

/** What the browser needs to open a checkout, and nothing more. */
export interface CheckoutOrder {
  /** The Razorpay order id, e.g. "order_ABC123". */
  orderId: string;
  /**
   * Paise, computed on the server from the coupon row. Sent so the checkout can
   * display it; NEVER read back from there.
   *
   * Worth being exact about what protects this, because it looks like a number
   * travelling to the browser and back. It does not travel back. Razorpay's
   * checkout is opened with an `order_id`, and the amount Razorpay charges is
   * the amount attached to that order when it was created here — editing this
   * field in the browser changes what the checkout window displays and nothing
   * whatsoever about what is taken. The webhook then matches on the order id
   * and reads the row this file wrote.
   */
  amount: number;
  currency: string;
  /** The publishable key id. See lib/razorpay/keys.ts on why this is safe. */
  keyId: string;
  /** The coupon actually applied, or null. Uppercase, as stored. */
  couponCode: string | null;
  /** Paise taken off, as computed here. Zero when no coupon applied. */
  discountAmount: number;
  /**
   * The signed-in host's own email and name, handed to the checkout as
   * `prefill` so Razorpay sends the receipt to the person who is paying.
   * Without it Razorpay falls back to whatever details it remembered on that
   * phone or browser, which may belong to someone else entirely.
   */
  hostEmail: string | null;
  hostName: string | null;
}

/** What the "Have a coupon?" field gets back. */
export type CouponPreview =
  | {
      ok: true;
      /** The code as stored, uppercase, so the field can show it back. */
      code: string;
      /** Paise. What the invitation costs without the code. */
      basePaise: number;
      /** Paise taken off. */
      discountPaise: number;
      /** Paise. What the host will actually be charged. */
      finalPaise: number;
    }
  | { ok: false; error: string };

/**
 * Prices an invitation with a typed code, without committing to anything.
 *
 * ────────────────────────────────────────────────────────────────────────────
 * WHAT THE BROWSER MAY SEND: an event id and a code string. That is the entire
 * argument list, and it is the entire argument list on the order path too. No
 * amount, no discount, no final price — there is no parameter here for one, so
 * there is nothing for a forged request to overstate.
 *
 * WHY THIS IS BEHIND A SESSION AND AN OWNERSHIP CHECK, when "is this code
 * valid" sounds harmless: without them this is a public oracle that answers yes
 * or no about any string, and a coupon code is short enough to be worth
 * grinding at. Requiring a signed-in host who owns an unpaid invitation does
 * not make guessing impossible, but it makes it cost an account and an event.
 *
 * NOTHING IS RESERVED. This tells the host what a code is worth right now. The
 * use is counted only when money is captured; see applyCapturedPayment.
 * ────────────────────────────────────────────────────────────────────────────
 */
export async function previewCoupon(
  eventId: string,
  rawCode: string,
): Promise<CouponPreview> {
  const code = normaliseCouponCode(rawCode);

  if (code.length === 0) {
    return { ok: false, error: "Enter a code to apply." };
  }

  const owned = await requireUnpaidOwnedEvent(eventId);

  if (!owned.ok) {
    return { ok: false, error: owned.error };
  }

  const lookup = await findUsableCoupon(code, eventId, owned.collection, owned.hostId);

  if (lookup.kind !== "ok") {
    return { ok: false, error: couponRefusalMessage(lookup.kind) };
  }

  const quote = quoteWithCoupon(lookup.coupon, owned.pricePaise);

  /*
    A code that leaves a test price is the owner's, for trying a payment, and
    is refused to everyone else as if it were switched off (lib/checkoutPrice.ts).
  */
  if (isTestPrice(quote.finalPaise) && !owned.mayPayTestPrice) {
    console.warn(
      `[payments] test-price code ${quote.code} refused for event ${eventId}: the account is not on TEST_PRICE_EMAILS.`,
    );
    return { ok: false, error: couponRefusalMessage("inactive") };
  }

  return {
    ok: true,
    code: quote.code,
    basePaise: quote.basePaise,
    discountPaise: quote.discountPaise,
    finalPaise: quote.finalPaise,
  };
}

/**
 * "Is this event yours, and is it still unpaid?" — asked the same way by both
 * paths below.
 *
 * Extracted so the preview and the order cannot answer it differently. The
 * select runs under the HOST'S OWN SESSION, so events_select_own (0001) is what
 * decides visibility; the `.eq("host_id")` beside it is the second lock
 * lib/db/events.ts uses on its update path, for the same reason.
 */
async function requireUnpaidOwnedEvent(
  eventId: string,
): Promise<
  | {
      ok: true;
      hostId: string;
      hostEmail: string | null;
      hostName: string | null;
      /**
       * What this invitation costs, in paise: its template's price, from the
       * template id in the row this request has just read under the host's
       * own session. The only source of a price anywhere in this file. No
       * caller passes one in, and nothing from the browser reaches it.
       */
      pricePaise: number;
      /**
       * The collection that template is in, from the same row: a flat coupon
       * is not for the AI Collection (lib/coupons/usable.ts).
       */
      collection: TemplateConfig["collection"];
      /**
       * Whether this account may pay a test price (lib/checkoutPrice.ts): its
       * confirmed email is on TEST_PRICE_EMAILS. Read off the session's own
       * user, never off anything the browser sent.
       */
      mayPayTestPrice: boolean;
    }
  | { ok: false; error: string }
> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError !== null || user === null) {
    return {
      ok: false,
      error: "You need to be signed in to publish an invitation.",
    };
  }

  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("id, is_paid, event_draft, card_config")
    .eq("id", eventId)
    .eq("host_id", user.id)
    .maybeSingle();

  if (eventError !== null) {
    console.error("[db] requireUnpaidOwnedEvent:", eventError);
    return { ok: false, error: "Could not load this invitation, please try again." };
  }

  /*
    Deliberately the same answer whether the event does not exist or belongs to
    someone else. Telling a signed-in host which of the two it was is telling
    them which event ids are real.
  */
  if (event === null) {
    return { ok: false, error: "This invitation could not be found." };
  }

  if (event.is_paid) {
    return { ok: false, error: "This invitation has already been published." };
  }

  /*
    ALREADY PAID FOR, AND NOT YET PUBLISHED. A payment the webhook would not
    apply is waiting for a person (lib/paymentReview.ts), and this host must
    not be charged a second time while it does: no order, no coupon preview
    and no free activation. Asked only now, after the row above was read under
    the host's own session. A read that fails refuses too, since the one thing
    it cannot be allowed to do is let a second payment through.
  */
  const review = await reviewState(event.id);

  if (review === "review") {
    return { ok: false, error: PAYMENT_UNDER_REVIEW_MESSAGE };
  }

  if (review === "unknown") {
    return { ok: false, error: "Could not load this invitation, please try again." };
  }

  /*
    A DATE BEFORE PAYMENT. A paid invitation is locked the day after its event
    and may only move its date so far (lib/eventLock.ts), and both are measured
    from the date it was paid with; one paid with no date would be open for
    ever. So payment waits for one, here, on the server, for the order and the
    coupon preview alike.
  */
  if (eventEndDate(event.event_draft) === null) {
    return {
      ok: false,
      error:
        "Add the event date before you publish. It is shown on the invitation, and the invitation closes after it.",
    };
  }

  /*
    Google sign-in puts the display name in user_metadata; an account made
    before sign in was Google-only may have none, and the checkout simply
    leaves the name field for the host.
  */
  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
  const rawName = metadata.full_name ?? metadata.name;
  const hostName =
    typeof rawName === "string" && rawName.trim().length > 0
      ? rawName.trim()
      : null;

  return {
    ok: true,
    hostId: user.id,
    hostEmail: user.email ?? null,
    hostName,
    pricePaise: templatePricePaise(event.card_config?.templateId),
    collection: getTemplate(event.card_config?.templateId).collection,
    mayPayTestPrice: accountMayPayTestPrice(user),
  };
}

/**
 * Creates a Razorpay order for one invitation and records it.
 *
 * THE AMOUNT IS NEVER AN ARGUMENT, and a coupon does not make it one. It is
 * computed here, in this request, from the price of the saved invitation's template and — when a code
 * was typed — from the coupon row read out of the database a few lines below. A
 * price that arrived from the browser would be a price the buyer chose: this is
 * a server action, and its arguments are whatever crossed the wire, not
 * whatever the button was rendered with.
 *
 * The coupon changes which ROW is consulted and nothing else. There is no
 * parameter for an amount, a discount or a final price, so a forged request has
 * nothing to overstate; the worst it can do is name a code that does not exist,
 * which is refused.
 *
 * OWNERSHIP IS ESTABLISHED FIRST, and by the database rather than by this
 * function. requireUnpaidOwnedEvent selects under the host's own session, so
 * events_select_own (0001) is what decides whether the row is visible at all: a
 * host asking about someone else's event gets no row back and is refused, and
 * the check cannot drift out of step with the policy because it *is* the
 * policy.
 *
 * AN ALREADY-PAID EVENT IS REFUSED, so a host cannot be charged twice for the
 * same invitation by leaving an old tab open and pressing the button in it.
 * This is a guard, not a guarantee: two checkouts opened in the same moment
 * both pass it. The guarantee is in the webhook, which will not apply a second
 * capture to an event already marked paid.
 */
export async function createPaymentOrder(
  eventId: string,
  /**
   * A coupon code the host typed, or null.
   *
   * A STRING, AND ONLY A STRING. This is the entire influence the browser has
   * over what it is charged: it names a code, and the server decides what that
   * code is worth by reading the row. Sending a different code changes which
   * row is read; there is no argument here that could change the arithmetic
   * applied to it, because the arithmetic takes the row and a server constant.
   *
   * An unusable code is REFUSED rather than ignored. Quietly falling back to
   * full price would open a checkout for ₹999 to a host who believes they are
   * paying ₹499 — the worst possible moment to be silently wrong.
   */
  rawCouponCode: string | null = null,
): Promise<DbResult<CheckoutOrder>> {
  const keyId = razorpayKeyId();

  /*
    Checked before anything else touches the network or the database. A
    deployment with no keys configured should say so plainly rather than fail
    somewhere deeper with a message about an HTTP 401 from Razorpay.
  */
  if (keyId === null) {
    return dbFailure(
      "createPaymentOrder/config",
      new Error("NEXT_PUBLIC_RAZORPAY_KEY_ID is not set."),
      "Payments are not set up on this deployment yet.",
    );
  }

  /*
    Identity and ownership first, before a coupon is looked up and long before
    Razorpay is called. Shared with previewCoupon so the two cannot drift.
  */
  const owned = await requireUnpaidOwnedEvent(eventId);

  if (!owned.ok) {
    return dbFailure(
      "createPaymentOrder/event",
      new Error(`Event ${eventId} is not available for payment`),
      owned.error,
    );
  }

  /*
    ────────────────────────────────────────────────────────────────────────
    THE AMOUNT IS RECOMPUTED HERE, EVERY TIME, FROM THE DATABASE.

    Not carried over from the preview, not read from a hidden field, not taken
    from the argument list — there is no argument that could carry it. The
    coupon row is fetched again in this request, and quoteWithCoupon applies it
    to the template's price, read on the server. A host who previewed a code
    an hour ago and had it deactivated in the meantime is refused now, because
    "now" is the only moment this function consults.
    ────────────────────────────────────────────────────────────────────────
  */
  let quote: CouponQuote | null = null;

  if (rawCouponCode !== null && normaliseCouponCode(rawCouponCode).length > 0) {
    const lookup = await findUsableCoupon(rawCouponCode, eventId, owned.collection, owned.hostId);

    if (lookup.kind !== "ok") {
      return dbFailure(
        "createPaymentOrder/coupon",
        new Error(`Coupon ${normaliseCouponCode(rawCouponCode)}: ${lookup.kind}`),
        couponRefusalMessage(lookup.kind),
      );
    }

    quote = quoteWithCoupon(lookup.coupon, owned.pricePaise);
  }

  /* No coupon is not a special case — it is a quote with nothing taken off. */
  const amount = quote?.finalPaise ?? owned.pricePaise;
  const discountAmount = quote?.discountPaise ?? 0;
  const couponCode = quote?.code ?? null;

  /*
    A code that covers the whole price is activated by activateWithFreeCoupon,
    not paid for; Razorpay would refuse a ₹0 order anyway. Reaching here with
    one means the page's applied code is out of date.
  */
  if (amount < RAZORPAY_MINIMUM_PAISE) {
    return dbFailure(
      "createPaymentOrder/free",
      new Error(`Coupon ${couponCode ?? "(none)"} makes event ${eventId} free`),
      "This code makes the invitation free. Apply it again to activate it.",
    );
  }

  /*
    A TEST PRICE IS FOR AN ALLOWLISTED ACCOUNT ONLY (lib/checkoutPrice.ts).
    Asked here as well as in previewCoupon, because this is the request that
    tells Razorpay what to charge: a page holding a code applied before, or a
    forged call naming the code, still ends here and is refused.
  */
  if (isTestPrice(amount) && !owned.mayPayTestPrice) {
    return dbFailure(
      "createPaymentOrder/test-price",
      new Error(
        `Coupon ${couponCode ?? "(none)"} leaves a test price of ${amount} paise on event ${eventId}, for an account not on TEST_PRICE_EMAILS`,
      ),
      couponRefusalMessage("inactive"),
    );
  }

  let orderId: string;

  try {
    const razorpay = createRazorpayClient();

    const order = await razorpay.orders.create({
      /* The server-computed figure, and the only one Razorpay is ever told. */
      amount,
      currency: INVITATION_CURRENCY,
      /*
        Razorpay caps the receipt at 40 characters. A uuid is 36, so the event
        id fits exactly and is the most useful thing to see in their dashboard:
        it is what a refund or a dispute would have to be traced back to.
      */
      receipt: eventId,
      /*
        Carried so a payment can be reconciled from Razorpay's side alone. The
        webhook does NOT trust these — it matches on the order id it stored
        itself — but a human reading a payment in their dashboard can see which
        invitation and which host it belonged to.
      */
      notes: {
        event_id: eventId,
        host_id: owned.hostId,
        /*
          Carried so a discounted payment can be explained from Razorpay's
          dashboard alone — "why is this one ₹499" is the first question a
          reconciliation asks. The webhook does NOT read these: it matches on
          the order id and trusts the payments row this file wrote.
        */
        ...(couponCode === null ? {} : { coupon_code: couponCode }),
      },
    });

    orderId = order.id;
  } catch (cause: unknown) {
    return dbFailure(
      "createPaymentOrder/razorpay",
      cause,
      "Could not start the payment, please try again.",
    );
  }

  /*
    The admin client, because 0009 grants no insert policy to any browser role.
    Reached only now, with the host identified and the event confirmed theirs.
  */
  const admin = createAdminClient();

  const row: PaymentInsert = {
    event_id: eventId,
    razorpay_order_id: orderId,
    /*
      What Razorpay was actually told to charge, and what the affiliate report
      later sums. Never the list price when a coupon applied — a payments table
      recording ₹999 for an order that took ₹499 would misstate revenue for
      good.
    */
    amount,
    status: "created",
    coupon_code: couponCode,
    discount_amount: discountAmount,
  };

  let { error: insertError } = await admin.from("payments").insert(row);

  /*
    ────────────────────────────────────────────────────────────────────────
    THE COLUMNS MAY NOT EXIST YET, and this is the one place in the payment
    path where that would be catastrophic rather than cosmetic.

    An application deploy reaches production the moment it is pushed; the
    migration in supabase/migrations/0010_coupons.sql waits for somebody to
    paste it into the SQL editor. In between, this insert names two columns
    public.payments does not have, PostgREST refuses the whole row, and the
    branch below turns that into "could not start the payment" — for EVERY
    host, coupon or not, until the migration lands. A feature nobody is using
    yet would have taken the checkout down with it.

    So the row outlives the columns, exactly as createEvent's does for its own
    pending columns. Both are dropped together because a discount with no code
    beside it is not half a record, it is a confusing one.

    A coupon cannot have been applied on this path: findUsableCoupon reads
    public.coupons, which the same migration creates, so a deployment missing
    these columns refuses a typed code long before here. The warning covers the
    half-applied case anyway — it is exactly the state nobody would think to
    look for.
    ────────────────────────────────────────────────────────────────────────
  */
  if (missingCouponColumns(insertError)) {
    console.error(
      "[db] createPaymentOrder: payments.coupon_code / payments.discount_amount do not exist. Apply supabase/migrations/0010_coupons.sql. Recording this order without them.",
    );

    if (couponCode !== null) {
      console.error(
        `[db] createPaymentOrder: order ${orderId} was discounted by coupon ${couponCode} and that fact could not be recorded.`,
      );
    }

    delete row.coupon_code;
    delete row.discount_amount;

    ({ error: insertError } = await admin.from("payments").insert(row));
  }

  if (insertError !== null) {
    /*
      The order exists at Razorpay and we failed to write it down. Refusing here
      is the safe end of that: an unrecorded order is one the webhook cannot
      match, so letting the host pay against it would take their money and leave
      nothing able to mark the invitation paid. An unused order simply expires.
    */
    return dbFailure(
      "createPaymentOrder/insert",
      insertError,
      "Could not start the payment, please try again.",
    );
  }

  return dbSuccess({
    orderId,
    amount,
    currency: INVITATION_CURRENCY,
    keyId,
    couponCode,
    discountAmount,
    hostEmail: owned.hostEmail,
    hostName: owned.hostName,
  });
}

/**
 * Activates an invitation with a code that covers the whole price. No Razorpay.
 *
 * The same two arguments as the order path, and the same rule: the browser
 * names a code and the server decides what it is worth. Ownership is checked
 * under the host's own session first, exactly as for an order.
 *
 * THE DATABASE DOES THE REST, IN ONE TRANSACTION. redeem_free_coupon (0014)
 * locks the coupon row, re-checks that it is active, unexpired, limited and has
 * a use left, that it really covers the list price, and that the invitation is
 * still unpaid and has a date — then writes a ₹0 'coupon' payment row, marks
 * the event paid as the webhook does, and counts the use. Two hosts redeeming
 * the last use at once: the second waits on the lock and is refused.
 *
 * The lookup and quote below run first only so the host gets the same messages
 * as on the order path; the function does not trust them.
 */
export async function activateWithFreeCoupon(
  eventId: string,
  rawCouponCode: string,
): Promise<DbResult<{ code: string }>> {
  const owned = await requireUnpaidOwnedEvent(eventId);

  if (!owned.ok) {
    return dbFailure(
      "activateWithFreeCoupon/event",
      new Error(`Event ${eventId} is not available for activation`),
      owned.error,
    );
  }

  const lookup = await findUsableCoupon(rawCouponCode, eventId, owned.collection, owned.hostId);

  if (lookup.kind !== "ok") {
    return dbFailure(
      "activateWithFreeCoupon/coupon",
      new Error(`Coupon ${normaliseCouponCode(rawCouponCode)}: ${lookup.kind}`),
      couponRefusalMessage(lookup.kind),
    );
  }

  const quote = quoteWithCoupon(lookup.coupon, owned.pricePaise);

  if (quote.finalPaise !== 0) {
    return dbFailure(
      "activateWithFreeCoupon/not-free",
      new Error(`Coupon ${quote.code} leaves ${quote.finalPaise} paise to pay`),
      "That code does not cover the full price.",
    );
  }

  /* Reached only now, with the host identified and the event confirmed theirs. */
  const { data: outcome, error } = await createAdminClient().rpc(
    "redeem_free_coupon",
    {
      p_event_id: eventId,
      p_code: quote.code,
      p_list_price: owned.pricePaise,
    },
  );

  if (error !== null) {
    return dbFailure(
      "activateWithFreeCoupon/rpc",
      error,
      "Could not activate the invitation, please try again.",
    );
  }

  if (outcome === "ok") {
    console.info(
      `[payments] event ${eventId} activated free with coupon ${quote.code}`,
    );
    return dbSuccess({ code: quote.code });
  }

  return dbFailure(
    "activateWithFreeCoupon/refused",
    new Error(`redeem_free_coupon(${quote.code}) answered ${String(outcome)}`),
    freeCouponRefusalMessage(outcome),
  );
}

/** The host's sentence for each reason redeem_free_coupon (0014) can refuse. */
function freeCouponRefusalMessage(outcome: string | null): string {
  switch (outcome) {
    case "unknown":
    case "inactive":
    case "expired":
    case "exhausted":
    case "wrong_event":
      return couponRefusalMessage(outcome);
    /* A free code with no usage limit is never honoured; see 0014. */
    case "no_limit":
      return couponRefusalMessage("inactive");
    case "not_free":
      return "That code does not cover the full price.";
    case "not_found":
      return "This invitation could not be found.";
    case "already_paid":
      return "This invitation has already been published.";
    case "no_date":
      return "Add the event date before you publish. It is shown on the invitation, and the invitation closes after it.";
    default:
      return "Could not activate the invitation, please try again.";
  }
}

/* ─────────────────────────── Birthday wishes ─────────────────────────── */

/*
  A BIRTHDAY WISH IS PAID FOR ON THE SAME PATH AS AN INVITATION, and these two
  functions are the card's two above, asked of a wish: the same session and
  ownership check first, the coupon row read again at each request, the
  amount worked out here and never taken from the browser, the same test-price
  guard before Razorpay is asked, Razorpay asked in this file only, and the
  order written to public.payments for the same webhook to settle
  (lib/db/applyPayment.ts). They are written out beside the card's rather
  than folded into them, so that the card's checkout is not changed at all.

  What differs: the price is one constant (WISH_PRICE_PAISE), a flat code is
  refused (lib/coupons/usable.ts, "wish"), a code that would make it free is
  refused too (there is no free path for a wish), and the words name a
  birthday wish rather than a card.
*/

/** The wish page's sentence for each reason a code is refused. */
function wishCouponMessage(kind: string): string {
  switch (kind) {
    case "unknown":
      return "That code was not recognised. Check it for typos.";
    case "inactive":
      return "That code is no longer available.";
    case "expired":
      return "That code has expired.";
    case "exhausted":
      return "That code has already been fully used.";
    case "wrong_account":
      return "This code is for another account.";
    case "wrong_event":
    case "flat_on_ai":
    case "flat_on_wish":
    case "personal_on_wish":
    case "free":
      return "This code does not work on birthday wishes.";
    default:
      return "Could not check that code, please try again.";
  }
}

/** The display name Google sign-in leaves in user_metadata, or null. */
function accountName(metadata: Record<string, unknown> | undefined): string | null {
  const raw = metadata?.full_name ?? metadata?.name;

  return typeof raw === "string" && raw.trim().length > 0 ? raw.trim() : null;
}

/**
 * "Is this wish yours, and is it still unpaid?", asked as requireUnpaidOwnedEvent
 * asks it of an invitation: under the maker's own session, so wishes_select_own
 * (0025) decides whether the row is visible, with host_id matched beside it.
 */
async function requireUnpaidOwnedWish(
  wishId: string,
): Promise<
  | {
      ok: true;
      hostId: string;
      hostEmail: string | null;
      hostName: string | null;
      /** WISH_PRICE_PAISE: the one source of a wish's price, never the browser. */
      pricePaise: number;
      /** As for an invitation: a confirmed email on TEST_PRICE_EMAILS, off the session. */
      mayPayTestPrice: boolean;
    }
  | { ok: false; error: string }
> {
  if (!WISH_ID.test(wishId)) {
    return { ok: false, error: "This wish was not found." };
  }

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError !== null || user === null) {
    return { ok: false, error: "Sign in to pay for this wish." };
  }

  const { data: wish, error: wishError } = await supabase
    .from("wishes")
    .select("id, is_paid")
    .eq("id", wishId)
    .eq("host_id", user.id)
    .maybeSingle();

  if (wishError !== null) {
    console.error("[db] requireUnpaidOwnedWish:", wishError);
    return { ok: false, error: "Could not load the wish. Please try again." };
  }

  /* The same answer whether it does not exist or is someone else's. */
  if (wish === null) {
    return { ok: false, error: "This wish was not found." };
  }

  if (wish.is_paid) {
    return { ok: false, error: "This wish is already paid for." };
  }

  /*
    Paid for and held for review (lib/paymentReview.ts): never charged again.
    A read that fails refuses too, as for an invitation.
  */
  const review = await wishReviewState(wish.id);

  if (review === "review") {
    return { ok: false, error: WISH_UNDER_REVIEW_MESSAGE };
  }

  if (review === "unknown") {
    return { ok: false, error: "Could not load the wish. Please try again." };
  }

  return {
    ok: true,
    hostId: user.id,
    hostEmail: user.email ?? null,
    hostName: accountName(user.user_metadata as Record<string, unknown> | undefined),
    pricePaise: WISH_PRICE_PAISE,
    mayPayTestPrice: accountMayPayTestPrice(user),
  };
}

const WISH_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Prices a wish with a typed code, without committing to anything: the wish's
 * previewCoupon. A wish id and a code string, and nothing else.
 */
export async function previewWishCoupon(
  wishId: string,
  rawCode: string,
): Promise<CouponPreview> {
  const code = normaliseCouponCode(rawCode);

  if (code.length === 0) {
    return { ok: false, error: "Enter a code first." };
  }

  const owned = await requireUnpaidOwnedWish(wishId);

  if (!owned.ok) {
    return { ok: false, error: owned.error };
  }

  const lookup = await findUsableCoupon(code, null, "wish", owned.hostId);

  if (lookup.kind !== "ok") {
    return { ok: false, error: wishCouponMessage(lookup.kind) };
  }

  const quote = quoteWithCoupon(lookup.coupon, owned.pricePaise);

  if (quote.finalPaise < RAZORPAY_MINIMUM_PAISE) {
    return { ok: false, error: wishCouponMessage("free") };
  }

  if (isTestPrice(quote.finalPaise) && !owned.mayPayTestPrice) {
    console.warn(
      `[payments] test-price code ${quote.code} refused for wish ${wishId}: the account is not on TEST_PRICE_EMAILS.`,
    );
    return { ok: false, error: wishCouponMessage("inactive") };
  }

  return {
    ok: true,
    code: quote.code,
    basePaise: quote.basePaise,
    discountPaise: quote.discountPaise,
    finalPaise: quote.finalPaise,
  };
}

/**
 * Creates a Razorpay order for one birthday wish and records it: the wish's
 * createPaymentOrder, with the same rules (see the note on that function).
 * THE AMOUNT IS NEVER AN ARGUMENT: WISH_PRICE_PAISE, less the stored coupon.
 */
export async function createWishPaymentOrder(
  wishId: string,
  rawCouponCode: string | null = null,
): Promise<DbResult<CheckoutOrder>> {
  const keyId = razorpayKeyId();

  if (keyId === null) {
    return dbFailure(
      "createWishPaymentOrder/config",
      new Error("NEXT_PUBLIC_RAZORPAY_KEY_ID is not set."),
      "Payments are not set up yet.",
    );
  }

  const owned = await requireUnpaidOwnedWish(wishId);

  if (!owned.ok) {
    return dbFailure(
      "createWishPaymentOrder/wish",
      new Error(`Wish ${wishId} is not available for payment`),
      owned.error,
    );
  }

  /* Read again now, whatever the preview said. */
  let quote: CouponQuote | null = null;

  if (rawCouponCode !== null && normaliseCouponCode(rawCouponCode).length > 0) {
    const lookup = await findUsableCoupon(rawCouponCode, null, "wish", owned.hostId);

    if (lookup.kind !== "ok") {
      return dbFailure(
        "createWishPaymentOrder/coupon",
        new Error(`Coupon ${normaliseCouponCode(rawCouponCode)}: ${lookup.kind}`),
        wishCouponMessage(lookup.kind),
      );
    }

    quote = quoteWithCoupon(lookup.coupon, owned.pricePaise);
  }

  const amount = quote?.finalPaise ?? owned.pricePaise;
  const discountAmount = quote?.discountPaise ?? 0;
  const couponCode = quote?.code ?? null;

  /* No free path for a wish: a code that would make it free is refused. */
  if (amount < RAZORPAY_MINIMUM_PAISE) {
    return dbFailure(
      "createWishPaymentOrder/free",
      new Error(`Coupon ${couponCode ?? "(none)"} makes wish ${wishId} free`),
      wishCouponMessage("free"),
    );
  }

  /* The same test-price guard as an invitation's, before Razorpay is asked. */
  if (isTestPrice(amount) && !owned.mayPayTestPrice) {
    return dbFailure(
      "createWishPaymentOrder/test-price",
      new Error(
        `Coupon ${couponCode ?? "(none)"} leaves a test price of ${amount} paise on wish ${wishId}, for an account not on TEST_PRICE_EMAILS`,
      ),
      wishCouponMessage("inactive"),
    );
  }

  let orderId: string;

  try {
    const razorpay = createRazorpayClient();

    const order = await razorpay.orders.create({
      amount,
      currency: INVITATION_CURRENCY,
      /* A uuid is 36 characters, inside Razorpay's 40. */
      receipt: wishId,
      /* For a person reading Razorpay's dashboard; the webhook never reads them. */
      notes: {
        wish_id: wishId,
        host_id: owned.hostId,
        ...(couponCode === null ? {} : { coupon_code: couponCode }),
      },
    });

    orderId = order.id;
  } catch (cause: unknown) {
    return dbFailure(
      "createWishPaymentOrder/razorpay",
      cause,
      "Could not start the payment. Please try again.",
    );
  }

  /* The admin client, reached only now, with the maker identified and the wish theirs. */
  const row: PaymentInsert = {
    wish_id: wishId,
    razorpay_order_id: orderId,
    amount,
    status: "created",
    coupon_code: couponCode,
    discount_amount: discountAmount,
  };

  const { error: insertError } = await createAdminClient().from("payments").insert(row);

  if (insertError !== null) {
    const pg = postgresError(insertError);

    if (
      pg !== null &&
      (pg.code === UNDEFINED_COLUMN || pg.code === SCHEMA_CACHE_MISS) &&
      pg.message.includes("wish_id")
    ) {
      console.error(
        "[db] createWishPaymentOrder: payments.wish_id does not exist. Apply supabase/migrations/0026_wish_payments.sql.",
      );
    }

    /* An unrecorded order could be paid and never settled: refused, and left to expire. */
    return dbFailure(
      "createWishPaymentOrder/insert",
      insertError,
      "Could not start the payment. Please try again.",
    );
  }

  return dbSuccess({
    orderId,
    amount,
    currency: INVITATION_CURRENCY,
    keyId,
    couponCode,
    discountAmount,
    hostEmail: owned.hostEmail,
    hostName: owned.hostName,
  });
}
