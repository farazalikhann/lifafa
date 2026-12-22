import type { Metadata, Viewport } from "next";
import type { ReactElement } from "react";
import { notFound, redirect } from "next/navigation";
import MetaPurchase from "@/components/dashboard/MetaPurchase";
import WishOwnerView from "@/components/wish/editor/WishOwnerView";
import { recentWishRazorpayPayment } from "@/lib/db/confirmedPayment";
import { wishReviewState } from "@/lib/db/paymentReview";
import { WISH_CONTENT } from "@/lib/metaPixel";
import { WISH_PRICE_PAISE } from "@/lib/pricing";
import { serverSiteOrigin } from "@/lib/serverSiteOrigin";
import { currentMakerId, ownWish, playableWish } from "@/lib/wish/server";

type Query = Record<string, string | string[] | undefined>;

export const metadata: Metadata = {
  title: "Your birthday wish · Lifafa",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#2b0a17" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * /wishes/<id>: the signed-in maker's page for one of their saved wishes
 * (components/wish/editor/WishOwnerView.tsx). Signed out, to sign in and back;
 * anyone else's wish is not found, as RLS returns nothing (migration 0025).
 */
export default async function WishOwnerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Query>;
}): Promise<ReactElement> {
  const { id } = await params;

  if (!UUID.test(id)) {
    notFound();
  }

  if ((await currentMakerId()) === null) {
    redirect(`/login?redirectTo=${encodeURIComponent(`/wishes/${id}`)}`);
  }

  const wish = await ownWish(id);

  if (wish === null) {
    notFound();
  }

  const query = await searchParams;

  /*
    Read beside each other: the photos' addresses, the link's origin, (unpaid)
    whether a payment is held for review, and (paid) the payment that paid for
    it in the last two days, for the ads' Purchase.
  */
  const [playable, origin, review, confirmed] = await Promise.all([
    playableWish(wish),
    serverSiteOrigin(),
    wish.isPaid ? Promise.resolve("clear" as const) : wishReviewState(wish.id),
    wish.isPaid ? recentWishRazorpayPayment(wish.id) : Promise.resolve(null),
  ]);

  return (
    <>
      <WishOwnerView
        id={wish.id}
        wish={playable}
        link={`${origin}/w/${wish.code}`}
        paid={wish.isPaid}
        underReview={review === "review"}
        pricePaise={WISH_PRICE_PAISE}
        justSaved={query.saved === "1"}
      />
      {confirmed === null ? null : (
        <MetaPurchase
          paymentId={confirmed.paymentId}
          amountPaise={confirmed.amountPaise}
          templateId={WISH_CONTENT}
          category={WISH_CONTENT}
        />
      )}
    </>
  );
}
