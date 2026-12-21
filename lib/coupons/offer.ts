import { cache } from "react";
import { unstable_cache } from "next/cache";
import { findUsableCoupon } from "@/lib/coupons/lookup";
import { CURRENT_OFFER, offerBanner, offerOpen, type OfferBanner } from "@/lib/offers";

/**
 * The offer on screen right now, or null: the banner over the coupon field on
 * the payment step, and the bar over the gallery and the live demos.
 *
 * DECIDED ON THE SERVER, AT THIS REQUEST, ON THE SERVER'S CLOCK. Two things
 * must both be true: the offer's own end has not passed (lib/offers.ts), and
 * its coupon is a usable row, by the same rule the preview and the order apply
 * (findUsableCoupon). So nothing offers a code that would be refused: not
 * before the coupon has been made in the admin, not after it is switched off,
 * and not after it ends. What a page is handed carries the server's time with
 * it, so the countdown on screen does not depend on the phone's clock.
 *
 * A server module: it reads the coupons table with the service-role key, through
 * lib/coupons/lookup.ts, which refuses to load in a browser.
 */

async function couponUsable(): Promise<boolean> {
  /* No invitation in hand: a code made for one card is never offered to all. */
  const lookup = await findUsableCoupon(CURRENT_OFFER.code, null, null);

  if (lookup.kind === "error") {
    /* Thrown, so that a failed read is not kept for the minute below. */
    throw new Error("the offer's coupon could not be read");
  }

  return lookup.kind === "ok";
}

/*
  The payment step: the coupon is read at this request, as the preview that
  follows a tap on its Apply will read it. Once per request: the page that
  shows the banner can start it early, beside its other reads. Also the live
  demos, which are built ahead at most once an hour (their bar asks again on
  each visit, through app/api/offer).
*/
export const liveOffer = cache(async (): Promise<OfferBanner | null> => {
  const now = new Date();

  if (!offerOpen(CURRENT_OFFER, now)) {
    return null;
  }

  try {
    return (await couponUsable()) ? offerBanner(CURRENT_OFFER, now) : null;
  } catch {
    return null;
  }
});

/*
  The gallery and the demos' bar (app/api/offer), which every visitor from an
  ad opens: whether the coupon is usable is read at most once a minute, so
  their answer never waits on the coupons table (the gallery's other reads are
  kept the same way). The end is still asked at each request, on the server's
  clock. Not for a page built ahead: what it keeps for a minute would have
  that page built again every minute.
*/
const couponUsableLately = unstable_cache(couponUsable, ["offer-coupon-usable-v1", CURRENT_OFFER.code], {
  revalidate: 60,
});

export const advertisedOffer = cache(async (): Promise<OfferBanner | null> => {
  const now = new Date();

  if (!offerOpen(CURRENT_OFFER, now)) {
    return null;
  }

  try {
    return (await couponUsableLately()) ? offerBanner(CURRENT_OFFER, now) : null;
  } catch {
    return null;
  }
});
