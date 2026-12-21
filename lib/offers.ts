/**
 * The offer shown to everyone: WEDDING8, 8% off any invitation until the end
 * of 28 December 2026, India time. The next offer is a change to
 * CURRENT_OFFER below and to nothing else.
 *
 * A REAL OFFER, AND THE COUPON IS WHAT MAKES IT ONE. The discount is the
 * WEDDING8 row in the coupons table, made in the admin's coupon form with
 * that day as its expiry; the server checks the row's own end date when the
 * code is previewed, when the order is made and when the payment is captured
 * (lib/coupons/usable.ts, lib/checkoutPrice.ts). This file only says which code
 * is offered, in what words and until when, so nothing is offered after the
 * moment the coupon itself stops working.
 *
 * THE END IS THE SAME INSTANT THE COUPON ENDS. The admin form keeps a coupon to
 * the end of the day it is given, 23:59:59 IST (app/admin/coupons/actions.ts),
 * and 28 December given there is exactly `endsAt` below.
 *
 * WHERE IT SHOWS. Over the coupon field on the payment step
 * (components/dashboard/CouponField.tsx), and as a slim bar over the gallery
 * and the live demos (components/offers/OfferBar.tsx), each with the time left
 * counting down. Which of these is on is decided by the server
 * (lib/coupons/offer.ts).
 *
 * No imports, on purpose: scripts/check-checkout-price.mjs runs this file with
 * Node as it is.
 */

export interface Offer {
  /** The coupon it offers, uppercase, as stored. */
  code: string;
  /** The moment it ends, with its offset: ISO 8601. */
  endsAt: string;
  /** The payment step's banner: its title and its line (components/dashboard/CouponField.tsx). */
  title: string;
  text: string;
  /** The bar over the gallery and the demos, before its countdown (components/offers/OfferBar.tsx). */
  bar: string;
}

export const CURRENT_OFFER: Offer = {
  code: "WEDDING8",
  endsAt: "2026-12-28T23:59:59+05:30",
  title: "Limited time offer",
  text: "Get 8% off with code WEDDING8. Ends 28 December.",
  bar: "8% off with code WEDDING8.",
};

/**
 * What a page is handed by the server while the offer is on: its words, its
 * end, and the server's clock at that moment (milliseconds since 1970), so the
 * countdown runs on the server's time and not on the phone's, which may be
 * wrong (hooks/useOfferCountdown.ts).
 */
export interface OfferBanner {
  code: string;
  title: string;
  text: string;
  bar: string;
  endsAt: string;
  serverNow: number;
}

/** Whether the offer is still on at this moment. Asked of the server's clock, never the browser's. */
export function offerOpen(offer: Offer, now: Date): boolean {
  return now.getTime() < Date.parse(offer.endsAt);
}

/** The offer as a page is handed it, at the server's `now`. */
export function offerBanner(offer: Offer, now: Date): OfferBanner {
  return {
    code: offer.code,
    title: offer.title,
    text: offer.text,
    bar: offer.bar,
    endsAt: offer.endsAt,
    serverNow: now.getTime(),
  };
}

/**
 * The time left, as the countdown says it: "6d 10h 15m 20s", the larger units
 * dropped once they reach nothing ("15m 20s"). Without seconds, for the bar:
 * "6d 10h 15m", or the seconds alone in the last minute. Whole seconds,
 * rounded up, so it reads "1s" until the very end and never "0s" before it.
 */
export function formatTimeLeft(ms: number, seconds: boolean): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const d = Math.floor(total / 86_400);
  const h = Math.floor((total % 86_400) / 3_600);
  const m = Math.floor((total % 3_600) / 60);
  const s = total % 60;

  if (total < 60) {
    return `${s}s`;
  }

  const parts: string[] = [];

  if (d > 0) {
    parts.push(`${d}d`);
  }

  if (d > 0 || h > 0) {
    parts.push(`${h}h`);
  }

  parts.push(`${m}m`);

  if (seconds) {
    parts.push(`${s}s`);
  }

  return parts.join(" ");
}
