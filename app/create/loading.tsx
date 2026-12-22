import type { ReactElement } from "react";
import { headers } from "next/headers";
import EditorSkeleton from "@/components/create/EditorSkeleton";
import GalleryFirstScreen from "@/components/wizard/GalleryFirstScreen";
import { galleryShown } from "@/lib/cards/arrange";
import { galleryArrangement } from "@/lib/cards/gallery";
import { advertisedOffer } from "@/lib/coupons/offer";
import { currentPersonalBanner } from "@/lib/coupons/personal";
import { razorpayKeyId } from "@/lib/razorpay/keys";
import { COLLECTION_PARAM, collectionNamed } from "@/lib/galleryCollection";
import { tickerReviews } from "@/lib/reviews/pinned";
import { CREATE_QUERY_HEADER, opensOnGallery } from "@/lib/opensOnGallery";
import { AFTER_SIGN_IN_PARAM, WIZARD_STEPS, WIZARD_STEP_PARAM, wizardStepId } from "@/lib/wizardSteps";

/**
 * What a visitor sees first on /create: the first bytes of the page when it
 * is opened from an ad or a link, and what shows between tapping "Create your
 * card" and the page arriving when it is reached from another page here.
 * Without it Next held the landing page on screen until the wizard was ready,
 * and on a slow connection the tap seemed to do nothing.
 *
 * THE GALLERY ITSELF, NOT A DRAWING OF IT, for an address that opens on the
 * gallery (lib/opensOnGallery.ts): GalleryFirstScreen, the real cards, whose
 * first row's pictures are the page's largest paint, preloaded here, under
 * the pinned reviews' ticker where there are any. The page
 * that replaces it draws the same screen, and the wizard after it the same
 * again, so nothing moves. Any other address (a step named, a template
 * chosen, a saved card, a card being handed over) shows the editor's
 * skeleton, as the page will, and fetches none of the gallery's pictures.
 *
 * This is sent before the page has read its query, so it reads the query
 * middleware.ts passes on with the request. Without it (an address under
 * /create that only redirects), the skeleton.
 */
export default async function CreateLoading(): Promise<ReactElement> {
  const search = (await headers()).get(CREATE_QUERY_HEADER);

  if (search === null) {
    return <EditorSkeleton />;
  }

  const query = new URLSearchParams(search);

  if (opensOnGallery(query)) {
    /*
      The same arrangement and the same reviews' ticker the page draws a
      moment later (one read of each per request, kept between them).
    */
    /*
      And the offers over it, as the page draws them: WEDDING8, and the
      signed-in account's personal offer in its place while that is on (read
      once per request, kept for the page; nothing is asked for a visitor
      with no session).
    */
    const [arrangement, reviews, offer, personal] = await Promise.all([
      galleryArrangement(),
      tickerReviews(),
      razorpayKeyId() !== null ? advertisedOffer() : Promise.resolve(null),
      razorpayKeyId() !== null ? currentPersonalBanner() : Promise.resolve(null),
    ]);

    return (
      <GalleryFirstScreen
        arrangement={galleryShown(arrangement)}
        reviews={reviews}
        offer={offer}
        personal={personal}
        welcome={query.has(AFTER_SIGN_IN_PARAM)}
        collection={collectionNamed(query.get(COLLECTION_PARAM))}
      />
    );
  }

  const step =
    wizardStepId(query.get(WIZARD_STEP_PARAM)) ??
    /* A template chosen opens on the details (app/create/page.tsx). */
    (query.get("template") !== null ? "details" : WIZARD_STEPS[0].id);

  return <EditorSkeleton step={step} />;
}
