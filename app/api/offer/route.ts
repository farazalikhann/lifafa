import { NextResponse } from "next/server";
import { advertisedOffer } from "@/lib/coupons/offer";
import { razorpayKeyId } from "@/lib/razorpay/keys";

/**
 * The offer as it stands at this moment, for the live demos' bar
 * (components/offers/OfferBar.tsx): { offer } with the server's time in it,
 * or { offer: null } once it is over, switched off, or payments are not set
 * up here.
 *
 * Why a request of its own: a demo is built ahead and kept for an hour
 * (app/demo/[templateId]/page.tsx), so its own HTML cannot say whether the
 * offer is still on for this visit, nor what time it is now. This answers
 * both, per request, on the server's clock (lib/coupons/offer.ts). Never kept
 * by the browser or the edge.
 *
 * Nothing secret in it: the same words, code and end the page already shows.
 * Left out of the middleware (middleware.ts): it needs no session.
 */
export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const offer = razorpayKeyId() !== null ? await advertisedOffer() : null;

  return NextResponse.json(
    { offer },
    { headers: { "cache-control": "no-store, max-age=0" } },
  );
}
