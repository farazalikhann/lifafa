import { createAdminClient } from "@/lib/supabase/admin";
import { captureRefusal, isTestPrice } from "@/lib/checkoutPrice";
import { hostMayPayTestPrice } from "@/lib/testPriceAccess";
import { WISH_PRICE_PAISE } from "@/lib/pricing";
import { templatePricePaise } from "@/templates/registry";

/**
 * Marking an order paid and publishing its invitation. The webhook's only write.
 *
 * ────────────────────────────────────────────────────────────────────────────
 * WHY THIS IS NOT IN lib/db/payments.ts, WHICH IS WHERE IT BELONGS OTHERWISE.
 *
 * That file is "use server", and in Next EVERY export of a "use server" module
 * becomes a registered Server Action — an endpoint with an id, callable over
 * HTTP. That is exactly right for createPaymentOrder, which a button has to be
 * able to call. It is exactly wrong for this function, which takes an order id
 * and a payment id and publishes an invitation without checking a signature,
 * because checking the signature is the caller's job.
 *
 * In practice its action id never reaches the browser, because no client
 * component imports it. But "the id is not published" is a weaker property than
 * "there is no endpoint", and this is the one function in the codebase where
 * the difference is worth a separate file: it is the single step that turns
 * money into a published invitation.
 *
 * A plain module, so it is reachable only by a server-side import. The route
 * handler imports it directly; nothing else imports it at all.
 * ────────────────────────────────────────────────────────────────────────────
 */

/** What applying a captured payment did, so the route can log it precisely. */
export type CaptureOutcome =
  /** This delivery is what marked the invitation paid. */
  | { kind: "applied"; eventId: string }
  /** This delivery is what marked a birthday wish paid (0026). */
  | { kind: "wish_applied"; wishId: string }
  /** A row was found, already paid. A repeat delivery; nothing to do. */
  | { kind: "duplicate" }
  /** No payments row carries this order id. Logged, then ignored. */
  | { kind: "unknown" }
  /**
   * Money arrived that is not the money this invitation costs: see the check
   * at the top of applyCapturedPayment. The invitation was not published; the
   * order was marked as under review (lib/paymentReview.ts) and nothing else
   * was written.
   */
  | {
      kind: "mismatch";
      /** The invitation the order was for; null on a birthday wish's order. */
      eventId: string | null;
      /** The birthday wish the order was for; null on an invitation's. */
      wishId: string | null;
      /** Who made the invitation, for the alert. Null when the event is gone. */
      hostId: string | null;
      reason: string;
      /** Paise. What Razorpay captured. */
      capturedPaise: number;
      /** Paise. What the order asked for. */
      orderPaise: number;
      /** Paise. What the invitation's template costs now. */
      pricePaise: number;
      /** The template the invitation is on now, as stored; absent is Classic. */
      templateId: string | null;
      /**
       * Whether this delivery is the one that marked the order. False on a
       * repeat, so the owner is emailed once for a payment and not once for
       * every delivery of it.
       */
      firstNotice: boolean;
    }
  /** The database refused. The only case the route answers non-2xx for. */
  | { kind: "error"; message: string };

/**
 * Applies a captured payment: the payments row first, then the event.
 *
 * ONLY EVER FROM A VERIFIED WEBHOOK. Nothing here re-checks the signature —
 * app/api/razorpay/webhook/route.ts has done that before calling, and this
 * function would happily publish any invitation it is handed. It must never be
 * called from the browser's success callback; see the note at the top of that
 * route for why the browser gets no say in whether money arrived.
 *
 * THE ADMIN CLIENT IS NOT OPTIONAL HERE. 0008's trigger silently discards any
 * write to events.is_paid from `anon` or `authenticated`, and 0009 grants no
 * update policy on payments to either. service_role is the only role Postgres
 * will accept these two statements from, which is the schema enforcing the same
 * rule this file is written around.
 *
 * IDEMPOTENT AT BOTH STEPS, because Razorpay retries a delivery it did not get
 * a 2xx for and will send the same capture more than once:
 *
 *  1. The payments update carries .eq("status", "created"). A row already paid
 *     does not match, so a second delivery updates nothing and gets back an
 *     empty array rather than overwriting paid_at with a later time.
 *  2. The events update carries .eq("is_paid", false), for the same reason.
 *
 * Neither is a read-then-write. The condition is part of the UPDATE statement,
 * so two deliveries arriving together are serialised by Postgres and exactly
 * one of them matches. A check in JavaScript between a select and an update
 * would leave a window where both could pass.
 */
export async function applyCapturedPayment(
  orderId: string,
  paymentId: string,
  /** What Razorpay says was captured, in paise, from the signed webhook. */
  capturedPaise: number,
): Promise<CaptureOutcome> {
  const admin = createAdminClient();

  /*
    THE AMOUNT IS CONFIRMED BEFORE ANYTHING IS WRITTEN. Two questions, both
    answered from rows the server wrote or the host saved, neither from the
    browser:

    1. Was what was captured what the order asked for? The order's row holds
       the amount this server computed when it made the order.

    2. Was the order made for a template that costs at least what the
       invitation's template costs now? An order's list price is what was
       charged plus what its coupon took off. A host could make an order on a
       ₹699 template, move the unpaid card to a ₹999 one in another tab, and
       then pay the first order; that must not publish the dearer card. Moving
       to a cheaper template after ordering is the host's own loss and is let
       through.

    And two more, below: a test price (lib/checkoutPrice.ts) must have been
    paid by an account allowed one, and an order made with a coupon must have
    been made before the coupon ended.

    An order that fails any is NOT settled and its invitation is not
    published. It is marked as under review instead, by markUnderReview below,
    so the host is told their money arrived and is never asked for it again,
    and the admin lists it under Payments to review to be put right by hand.
  */
  const { data: order, error: orderError } = await admin
    .from("payments")
    /*
      Every column, rather than a list naming wish_id: that column exists
      only once 0026 is applied, and a list naming it would fail every
      invitation's capture until then. Read as `order.wish_id ?? null`.
    */
    .select("*")
    .eq("razorpay_order_id", orderId)
    .maybeSingle();

  if (orderError !== null) {
    console.error("[razorpay] could not read the payment row:", orderError);
    return { kind: "error", message: "payments read failed" };
  }

  if (order !== null && order.status === "created") {
    /*
      What was paid for: an invitation, as always, or a birthday wish (0026),
      whose price is the one constant and whose maker is its host_id. The
      checks that follow are the same for both.
    */
    const wishId = order.wish_id ?? null;

    const { data: event, error: eventReadError } =
      wishId === null && order.event_id !== null
        ? await admin
            .from("events")
            .select("host_id, card_config")
            .eq("id", order.event_id)
            .maybeSingle()
        : { data: null, error: null };

    if (eventReadError !== null) {
      console.error("[razorpay] could not read the event:", eventReadError);
      return { kind: "error", message: "events read failed" };
    }

    const { data: wish, error: wishReadError } =
      wishId === null
        ? { data: null, error: null }
        : await admin.from("wishes").select("host_id").eq("id", wishId).maybeSingle();

    if (wishReadError !== null) {
      console.error("[razorpay] could not read the wish:", wishReadError);
      return { kind: "error", message: "wishes read failed" };
    }

    const hostId = wishId === null ? (event?.host_id ?? null) : (wish?.host_id ?? null);
    const subjectGone = wishId === null ? event === null : wish === null;

    const pricePaise =
      wishId === null ? templatePricePaise(event?.card_config?.templateId) : WISH_PRICE_PAISE;

    /*
      3. Was a test price paid by an account allowed one? createPaymentOrder
         refuses anyone else, so this catches an order made before that rule,
         or a rule bypassed. The host's account is read only for a test price.
    */
    let hostAllowed = true;

    if (isTestPrice(order.amount)) {
      const allowed = hostId === null ? false : await hostMayPayTestPrice(hostId);

      if (allowed === null) {
        return { kind: "error", message: "host read failed" };
      }

      hostAllowed = allowed;
    }

    /*
      4. Was the order's coupon still on when the order was made? Its end date
         is read from the coupon row now; the order's time is the row's own.
    */
    let coupon: { code: string; endsAt: string | null; ownerId: string | null } | null = null;

    if (order.coupon_code !== null) {
      /*
        Every column, rather than a list naming user_id (0027): a list naming
        it would fail every coupon order's capture until 0027 is applied. Read
        as `couponRow.user_id ?? null`.
      */
      const { data: couponRow, error: couponError } = await admin
        .from("coupons")
        .select("*")
        .eq("code", order.coupon_code)
        .maybeSingle();

      if (couponError !== null) {
        console.error("[razorpay] could not read the order's coupon:", couponError);
        return { kind: "error", message: "coupons read failed" };
      }

      coupon = {
        code: order.coupon_code,
        endsAt: couponRow?.expires_at ?? null,
        /* 5. A personal code (the sign-in offer) is its own account's, and for cards only. */
        ownerId: couponRow?.user_id ?? null,
      };
    }

    const reason = captureRefusal({
      capturedPaise,
      orderPaise: order.amount,
      discountPaise: order.discount_amount ?? 0,
      pricePaise: subjectGone ? null : pricePaise,
      hostMayPayTestPrice: hostAllowed,
      coupon,
      orderMadeAt: order.created_at,
      hostId,
      wish: wishId !== null,
    });

    if (reason !== null) {
      const marked = await markUnderReview(orderId, paymentId);

      if (marked === "error") {
        return { kind: "error", message: "payments review mark failed" };
      }

      const storedTemplate: unknown = event?.card_config?.templateId;

      return {
        kind: "mismatch",
        eventId: order.event_id,
        wishId,
        hostId,
        reason,
        capturedPaise,
        orderPaise: order.amount,
        pricePaise,
        templateId: typeof storedTemplate === "string" ? storedTemplate : null,
        firstNotice: marked === "marked",
      };
    }
  }

  const { data: updated, error: paymentError } = await admin
    .from("payments")
    .update({
      razorpay_payment_id: paymentId,
      status: "paid",
      paid_at: new Date().toISOString(),
    })
    .eq("razorpay_order_id", orderId)
    .eq("status", "created")
    /* Every column, for wish_id, as above. */
    .select("*");

  if (paymentError !== null) {
    console.error("[razorpay] could not update the payment row:", paymentError);
    return { kind: "error", message: "payments update failed" };
  }

  if (updated.length === 0) {
    /*
      Either a repeat delivery or an order this deployment never created. Told
      apart with one more read, because the two mean different things to whoever
      reads the log: a duplicate is the system working, and an unknown order is
      either a stray webhook or a row that went missing.
    */
    const { data: existing } = await admin
      .from("payments")
      .select("*")
      .eq("razorpay_order_id", orderId)
      .maybeSingle();

    if (existing === null) {
      return { kind: "unknown" };
    }

    /*
      A birthday wish whose row was settled by an earlier delivery that then
      failed to mark the wish (it answered 500 so Razorpay would send this
      one). Marked now; a wish already marked matches nothing and nothing
      happens. An invitation's repeat is answered as it always was.
    */
    const settledWish = existing.wish_id ?? null;

    if (
      settledWish !== null &&
      existing.status === "paid" &&
      existing.razorpay_payment_id === paymentId
    ) {
      const healed = await publishWishSettled(settledWish, paymentId, existing.coupon_code);

      if (healed.kind === "error") {
        return healed;
      }
    }

    return { kind: "duplicate" };
  }

  const settled = updated[0];
  const settledWish = settled.wish_id ?? null;

  if (settledWish !== null) {
    return publishWishSettled(settledWish, paymentId, settled.coupon_code);
  }

  /* 0026's check: a row with no wish has an event. Said for the type. */
  if (settled.event_id === null) {
    console.error(`[razorpay] order ${orderId} names neither an event nor a wish.`);
    return { kind: "error", message: "payment row names nothing" };
  }

  return publishSettled(
    settled.event_id,
    paymentId,
    settled.coupon_code,
  );
}

/**
 * The second half of settling a birthday wish's order: the wish is marked
 * paid, then its coupon's use counted, as publishSettled does for an event.
 *
 * The service role, as for an event: 0025's trigger puts is_paid and
 * payment_id back for anyone else. The condition is in the UPDATE, so of two
 * deliveries exactly one marks the wish, and only that one counts the coupon.
 */
async function publishWishSettled(
  wishId: string,
  paymentId: string,
  couponCode: string | null,
): Promise<{ kind: "wish_applied"; wishId: string } | { kind: "error"; message: string }> {
  const { data: marked, error } = await createAdminClient()
    .from("wishes")
    .update({ is_paid: true, payment_id: paymentId })
    .eq("id", wishId)
    .eq("is_paid", false)
    .select("id");

  if (error !== null) {
    console.error(`[razorpay] payment ${paymentId} recorded but wish ${wishId} was not marked paid:`, error);
    return { kind: "error", message: "wishes update failed" };
  }

  if (marked.length > 0 && couponCode !== null) {
    await countCouponUse(couponCode, paymentId);
  }

  return { kind: "wish_applied", wishId };
}

/**
 * Marks an order as paid for and not applied: under review.
 *
 * The row keeps its status and is given the payment's id, which is the whole
 * mark; see lib/paymentReview.ts. The condition is in the UPDATE, as everywhere
 * in this file: only a 'created' row with no payment id yet is matched, so of
 * two deliveries of one capture exactly one is told "marked" and the other
 * "already".
 *
 * A failure is an error for the route to answer 500 with, so Razorpay sends the
 * capture again: an unmarked order is a host who has paid and is still shown a
 * pay button.
 */
async function markUnderReview(
  orderId: string,
  paymentId: string,
): Promise<"marked" | "already" | "error"> {
  const { data, error } = await createAdminClient()
    .from("payments")
    .update({ razorpay_payment_id: paymentId })
    .eq("razorpay_order_id", orderId)
    .eq("status", "created")
    .is("razorpay_payment_id", null)
    .select("id");

  if (error !== null) {
    console.error(
      `[razorpay] could not mark order ${orderId} (payment ${paymentId}) as under review:`,
      error,
    );
    return "error";
  }

  return data.length > 0 ? "marked" : "already";
}

/** What settling a payment under review by hand did. */
export type ReviewOutcome =
  | {
      kind: "published";
      /** The invitation published; null when the payment was a birthday wish's. */
      eventId: string | null;
      /** The birthday wish marked paid; null when the payment was an invitation's. */
      wishId: string | null;
      paymentId: string;
    }
  /** No such row, or it is no longer under review: settled by someone else. */
  | { kind: "gone" }
  | { kind: "error"; message: string };

/**
 * Settles a payment under review as it stands, and publishes its invitation.
 *
 * ONLY EVER FROM AN ADMIN, who has looked at what was paid and decided it is
 * enough: app/admin/payments/actions.ts checks the admin session before
 * calling. Like applyCapturedPayment, this checks nothing about who is asking.
 *
 * The same two writes in the same order as a webhook's, with the same
 * conditions, so pressing the button twice, or two admins pressing it at once,
 * settles the row once. The amount on the row is left as the order's: what was
 * actually captured is in Razorpay under the payment id the row now carries.
 */
export async function publishReviewedPayment(
  paymentRowId: string,
): Promise<ReviewOutcome> {
  const { data: updated, error } = await createAdminClient()
    .from("payments")
    .update({ status: "paid", paid_at: new Date().toISOString() })
    .eq("id", paymentRowId)
    .eq("status", "created")
    .not("razorpay_payment_id", "is", null)
    /* Every column, for wish_id (0026), as in applyCapturedPayment. */
    .select("*");

  if (error !== null) {
    console.error("[admin] could not settle the reviewed payment:", error);
    return { kind: "error", message: "payments update failed" };
  }

  const row = updated[0];

  if (row === undefined || row.razorpay_payment_id === null) {
    return { kind: "gone" };
  }

  const wishId = row.wish_id ?? null;

  if (wishId !== null) {
    const marked = await publishWishSettled(wishId, row.razorpay_payment_id, row.coupon_code);

    return marked.kind === "wish_applied"
      ? { kind: "published", eventId: null, wishId, paymentId: row.razorpay_payment_id }
      : { kind: "error", message: marked.message };
  }

  if (row.event_id === null) {
    return { kind: "error", message: "payment row names nothing" };
  }

  const outcome = await publishSettled(
    row.event_id,
    row.razorpay_payment_id,
    row.coupon_code,
  );

  return outcome.kind === "applied"
    ? { kind: "published", eventId: row.event_id, wishId: null, paymentId: row.razorpay_payment_id }
    : { kind: "error", message: outcome.message };
}

/**
 * The second half of settling: the event, then the coupon's count. Reached
 * only by a caller whose own UPDATE has just turned one 'created' row 'paid'.
 */
async function publishSettled(
  eventId: string,
  paymentId: string,
  couponCode: string | null,
): Promise<{ kind: "applied"; eventId: string } | { kind: "error"; message: string }> {
  const admin = createAdminClient();

  /*
    The second write, and the one that actually publishes the invitation.

    Separate statements rather than one transaction: PostgREST has no
    transaction spanning two requests, and the ORDER matters more than the
    atomicity here. The payment row is the evidence, so it is written first. If
    this second update fails, the log names an order whose money arrived and
    whose invitation is still unpublished — a recoverable state someone can act
    on. The reverse, a published invitation with no payment behind it, is not.
  */
  const { error: eventError } = await admin
    .from("events")
    .update({ is_paid: true, payment_id: paymentId })
    .eq("id", eventId)
    .eq("is_paid", false);

  if (eventError !== null) {
    console.error(
      `[razorpay] payment ${paymentId} recorded but event ${eventId} was not published:`,
      eventError,
    );
    return { kind: "error", message: "events update failed" };
  }

  /*
    ──────────────────────────────────────────────────────────────────────────
    THE COUPON'S USE IS COUNTED HERE AND NOWHERE ELSE.

    Not when the host typed the code, not when the order was created — both of
    those are intentions, and a limited code consumed by intentions is a code
    exhausted by people who never paid. This line runs only on the branch where
    a payments update matched exactly one 'created' row, which is to say only
    for the delivery, or the admin's press, that settled the order. A repeat
    took its caller's empty path and never reached it.

    LAST, AND DELIBERATELY. The invitation is published first. A counter that
    fails to tick is a reporting inaccuracy; an invitation that fails to publish
    is a host who paid for nothing.
    ──────────────────────────────────────────────────────────────────────────
  */
  if (couponCode !== null) {
    await countCouponUse(couponCode, paymentId);
  }

  return { kind: "applied", eventId };
}

/**
 * Advances a coupon's used_count by one, atomically, and never fails a payment.
 *
 * THE INCREMENT IS A DATABASE STATEMENT, NOT A READ AND A WRITE. redeem_coupon()
 * (0010) puts the limit check inside the UPDATE's own WHERE clause, so two
 * captures arriving together are serialised by Postgres and the second one
 * re-evaluates `used_count < max_uses` against the value the first just wrote.
 * Doing this in TypeScript — select the count, add one, update — would leave a
 * window between the check and the write that both could walk through.
 *
 * A FALSE ANSWER IS LOGGED, NOT ACTED ON, and the reason is worth stating
 * because it is the one real gap in this feature. `max_uses` is enforced when
 * the order is created; the use is counted when the money lands. Between those
 * two moments another host can capture the last remaining use. Both have then
 * paid a discounted price and only one is counted, so a code with max_uses = 10
 * can be honoured an eleventh time if two checkouts overlap on the last one.
 *
 * The alternative — refusing to publish an invitation whose money has already
 * been taken — is plainly worse. The overrun is bounded by how many checkouts
 * can be open at once, it is visible in the log line below, and the affiliate
 * report counts payments rather than used_count, so commission stays exact
 * either way.
 */
async function countCouponUse(
  couponCode: string,
  paymentId: string,
): Promise<void> {
  const admin = createAdminClient();

  const { data: counted, error } = await admin.rpc("redeem_coupon", {
    p_code: couponCode,
  });

  if (error !== null) {
    console.error(
      `[razorpay] payment ${paymentId} applied, but coupon ${couponCode} could not be counted:`,
      error,
    );
    return;
  }

  if (counted !== true) {
    console.warn(
      `[razorpay] payment ${paymentId} used coupon ${couponCode} after it stopped being redeemable — the code was honoured and the count was not advanced.`,
    );
  }
}
