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
import { isWishReactionKey, replyTimeIst, wishReactionLabel, type WishReplyItem } from "@/lib/wish/replies";
import { currentMakerId, ownWish, playableWish, wishReplies } from "@/lib/wish/server";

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
    it in the last two days, for the ads' Purchase, and the birthday person's
    replies (0028).
  */
  const [playable, origin, review, confirmed, replies] = await Promise.all([
    playableWish(wish),
    serverSiteOrigin(),
    wish.isPaid ? Promise.resolve("clear" as const) : wishReviewState(wish.id),
    wish.isPaid ? recentWishRazorpayPayment(wish.id) : Promise.resolve(null),
    wish.isPaid ? wishReplies(wish.id) : Promise.resolve(null),
  ]);
  /* Written out here, in India time, so the page and the browser never disagree about a time. */
  const now = new Date();
  const listed: WishReplyItem[] | null =
    replies === null
      ? null
      : replies.replies.map((reply) => ({
          id: reply.id,
          reaction: reply.reaction !== null && isWishReactionKey(reply.reaction) ? wishReactionLabel(reply.reaction) : null,
          message: reply.message,
          at: reply.createdAt,
          when: replyTimeIst(reply.createdAt, now),
        }));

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
        replies={listed}
        moreReplies={replies?.more ?? false}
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
