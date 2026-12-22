import { coverNameLine, resolveCoverNames } from "@/lib/cardFormat";
import { dbFailure, dbSuccess, type DbResult } from "@/lib/db/result";
import { WISH_PRICE_PAISE } from "@/lib/pricing";
import { createAdminClient } from "@/lib/supabase/admin";
import { getTemplate } from "@/templates/registry";
import { toStoredEvent } from "@/types/database";

/**
 * The admin's list of payments under review (lib/paymentReview.ts): orders a
 * host has paid that the webhook would not apply.
 *
 * Read with the service role, as everything in lib/admin is, and only ever
 * from a server page that has been past requireAdminSession().
 */

/** What publishReviewedPaymentAction answers; shared with its button. */
export type PublishReviewedResult = { ok: true } | { ok: false; error: string };

export interface AdminReviewPayment {
  /** The payments row, which is what the publish action is given. */
  id: string;
  /** What the order was for: an invitation, or a birthday wish (0026). */
  kind: "card" | "wish";
  /** The invitation; null on a wish's row. */
  eventId: string | null;
  /** The birthday wish; null on an invitation's row. */
  wishId: string | null;
  /** Null when the event has since been deleted. */
  eventTitle: string | null;
  inviteCode: string | null;
  hostEmail: string | null;
  /** Already live, by a free activation or another payment (a wish: already marked paid). */
  eventIsPaid: boolean;
  paymentId: string;
  orderId: string | null;
  /** Paise. What the order asked for, which is what the row holds. */
  orderPaise: number;
  /** Paise the order's coupon took off. */
  discountPaise: number;
  couponCode: string | null;
  templateName: string;
  /** Paise. What the invitation's template costs now. */
  pricePaise: number;
  /** When the order was made. */
  createdAt: string;
}

/**
 * At most this many, oldest first. The list is meant to be empty; a deployment
 * with more than this waiting has a different problem than a long page.
 */
const REVIEW_LIMIT = 100;

export async function listPaymentsUnderReview(): Promise<
  DbResult<readonly AdminReviewPayment[]>
> {
  const admin = createAdminClient();

  const { data: payments, error } = await admin
    .from("payments")
    /* Every column: wish_id exists only once 0026 is applied, and naming it before would fail this list. */
    .select("*")
    .eq("status", "created")
    .not("razorpay_payment_id", "is", null)
    .order("created_at", { ascending: true })
    .limit(REVIEW_LIMIT);

  if (error !== null) {
    return dbFailure(
      "admin/listPaymentsUnderReview",
      error,
      "Could not load the payments to review.",
    );
  }

  if (payments.length === 0) {
    return dbSuccess([]);
  }

  const eventIds = [
    ...new Set(payments.flatMap((payment) => (payment.event_id === null ? [] : [payment.event_id]))),
  ];
  const wishIds = [
    ...new Set(payments.flatMap((payment) => (payment.wish_id == null ? [] : [payment.wish_id]))),
  ];

  const { data: events, error: eventsError } =
    eventIds.length === 0
      ? { data: [], error: null }
      : await admin.from("events").select("*").in("id", eventIds);

  if (eventsError !== null) {
    return dbFailure(
      "admin/listPaymentsUnderReview/events",
      eventsError,
      "Could not load the payments to review.",
    );
  }

  const { data: wishes, error: wishesError } =
    wishIds.length === 0
      ? { data: [], error: null }
      : await admin.from("wishes").select("id, host_id, code, is_paid").in("id", wishIds);

  if (wishesError !== null) {
    return dbFailure(
      "admin/listPaymentsUnderReview/wishes",
      wishesError,
      "Could not load the payments to review.",
    );
  }

  const eventsById = new Map(events.map((event) => [event.id, event]));
  const wishesById = new Map(wishes.map((wish) => [wish.id, wish]));

  /* A handful of hosts at most, each one lookup; a failed one reads "no email". */
  const hostIds = [
    ...new Set([...events.map((event) => event.host_id), ...wishes.map((wish) => wish.host_id)]),
  ];
  const emails = new Map<string, string | null>(
    await Promise.all(
      hostIds.map(async (hostId): Promise<[string, string | null]> => {
        const { data, error: userError } =
          await admin.auth.admin.getUserById(hostId);

        if (userError !== null) {
          console.error(`[admin] could not read host ${hostId}:`, userError);
          return [hostId, null];
        }

        return [hostId, data.user?.email ?? null];
      }),
    ),
  );

  return dbSuccess(
    payments.flatMap((payment): AdminReviewPayment[] => {
      /* The query asked for rows that have one; this is for the type. */
      if (payment.razorpay_payment_id === null) {
        return [];
      }

      const wishId = payment.wish_id ?? null;

      if (wishId !== null) {
        const wish = wishesById.get(wishId);

        return [
          {
            id: payment.id,
            kind: "wish",
            eventId: null,
            wishId,
            /* A birthday wish's names are the maker's private words: the list says what it is. */
            eventTitle: wish === undefined ? null : "Birthday wish",
            inviteCode: wish?.code ?? null,
            hostEmail: wish === undefined ? null : (emails.get(wish.host_id) ?? null),
            eventIsPaid: wish?.is_paid ?? false,
            paymentId: payment.razorpay_payment_id,
            orderId: payment.razorpay_order_id,
            orderPaise: payment.amount,
            discountPaise: payment.discount_amount ?? 0,
            couponCode: payment.coupon_code,
            templateName: "Birthday wish",
            pricePaise: WISH_PRICE_PAISE,
            createdAt: payment.created_at,
          },
        ];
      }

      const row = payment.event_id === null ? undefined : eventsById.get(payment.event_id);
      const event = row === undefined ? null : toStoredEvent(row);
      const template = getTemplate(event?.config.templateId);

      return [
        {
          id: payment.id,
          kind: "card",
          eventId: payment.event_id,
          wishId: null,
          eventTitle:
            event === null
              ? null
              : coverNameLine(
                  resolveCoverNames(event.draft, event.config.occasionId, "en"),
                ),
          inviteCode: event?.inviteCode ?? null,
          hostEmail: row === undefined ? null : (emails.get(row.host_id) ?? null),
          eventIsPaid: row?.is_paid ?? false,
          paymentId: payment.razorpay_payment_id,
          orderId: payment.razorpay_order_id,
          orderPaise: payment.amount,
          discountPaise: payment.discount_amount ?? 0,
          couponCode: payment.coupon_code,
          templateName: template.name,
          pricePaise: template.price,
          createdAt: payment.created_at,
        },
      ];
    }),
  );
}
