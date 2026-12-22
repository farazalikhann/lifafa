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
 * A PERSONAL CODE IS ITS ACCOUNT'S ALONE (coupons.user_id, 0027): the 16% a
 * person is given when they first sign in (lib/coupons/personal.ts). Any other
 * account is refused, asked right after "inactive" so that someone else's code
 * never says more about itself than whose it is. It is for wedding cards of
 * every collection, and not for a birthday wish.
 *
 * Compared with `now` here and with the database's own clock in
 * redeem_coupon()'s WHERE clause (0010). Two clocks, allowed to disagree by the
 * width of a request: this one decides what the host is shown and charged, and
 * the database's decides whether the use is counted.
 */
export function couponRefusal(
  coupon: Pick<
    CouponRow,
    "is_active" | "expires_at" | "max_uses" | "used_count" | "event_id" | "discount_type" | "user_id"
  >,
  now: Date,
  /** The invitation the code is being used on; null where there is none (the offer banner). */
  eventId: string | null,
  /**
   * The collection that invitation's template is in, read on the server;
   * "wish" for a birthday wish; null where there is none.
   */
  collection: TemplateConfig["collection"] | "wish" | null,
  /** The signed-in account using it, read on the server; null where there is none. */
  userId: string | null = null,
):
  | "inactive"
  | "expired"
  | "exhausted"
  | "wrong_event"
  | "wrong_account"
  | "flat_on_ai"
  | "flat_on_wish"
  | "personal_on_wish"
  | null {
  if (!coupon.is_active) {
    return "inactive";
  }

  /* A personal code works for its own account alone (coupons.user_id, 0027). */
  const ownedBy = coupon.user_id ?? null;

  if (ownedBy !== null && ownedBy !== userId) {
    return "wrong_account";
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

  if (collection === "wish" && ownedBy !== null) {
    return "personal_on_wish";
  }

  return null;
}
