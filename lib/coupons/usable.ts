import type { TemplateConfig } from "@/templates/types";
import type { CouponRow } from "@/types/database";

/**
 * Whether a stored coupon may be used at a given moment, and if not, why.
 *
 * The rules findUsableCoupon (lib/coupons/lookup.ts) applies to the row it has
 * read, kept apart from the read so they can be checked at any moment without
 * a database: scripts/check-checkout-price.mjs runs this file with Node and asks
 * it about a coupon after its end date.
 *
 * THE ORDER OF THE CHECKS IS THE ORDER OF THE MESSAGES: inactive first, then
 * expired, then exhausted, so a code that is all three reports the most
 * fundamental reason rather than an incidental one.
 *
 * A FLAT CODE IS NOT FOR THE AI COLLECTION. Its amount was set against the
 * ₹699 and ₹999 cards, so on a ₹299 one it could take everything off (₹300
 * off) or nearly everything. A percent code works on every card. Asked last,
 * so a code nobody can use any more says that rather than this.
 *
 * NOR FOR A BIRTHDAY WISH (₹149), for the same reason: "wish" in place of a
 * collection. A code made for one invitation is not for a wish either, since
 * a wish has no event id to match it.
 *
 * Compared with `now` here and with the database's own clock in
 * redeem_coupon()'s WHERE clause (0010). Two clocks, allowed to disagree by the
 * width of a request: this one decides what the host is shown and charged, and
 * the database's decides whether the use is counted.
 */
export function couponRefusal(
  coupon: Pick<
    CouponRow,
    "is_active" | "expires_at" | "max_uses" | "used_count" | "event_id" | "discount_type"
  >,
  now: Date,
  /** The invitation the code is being used on; null where there is none (the offer banner). */
  eventId: string | null,
  /**
   * The collection that invitation's template is in, read on the server;
   * "wish" for a birthday wish; null where there is none.
   */
  collection: TemplateConfig["collection"] | "wish" | null,
): "inactive" | "expired" | "exhausted" | "wrong_event" | "flat_on_ai" | "flat_on_wish" | null {
  if (!coupon.is_active) {
    return "inactive";
  }

  /* A code made for one invitation (coupons.event_id, 0018) works on that one alone. */
  const onlyFor = coupon.event_id ?? null;

  if (onlyFor !== null && onlyFor !== eventId) {
    return "wrong_event";
  }

  if (coupon.expires_at !== null && Date.parse(coupon.expires_at) <= now.getTime()) {
    return "expired";
  }

  if (coupon.max_uses !== null && coupon.used_count >= coupon.max_uses) {
    return "exhausted";
  }

  if (collection === "ai" && coupon.discount_type === "flat") {
    return "flat_on_ai";
  }

  if (collection === "wish" && coupon.discount_type === "flat") {
    return "flat_on_wish";
  }

  return null;
}
