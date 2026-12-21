import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import DemoViewContent from "@/components/analytics/DemoViewContent";
import DemoCreateBar, { DEMO_CREATE_BAR_SELECTOR } from "@/components/invite/DemoCreateBar";
import CardFontsEarly from "@/components/invite/CardFontsEarly";
import SampleBanner from "@/components/invite/SampleBanner";
import SampleExperience from "@/components/invite/SampleExperience";
import { demoCardMusic } from "@/lib/cards/music";
import { liveOffer } from "@/lib/coupons/offer";
import { razorpayKeyId } from "@/lib/razorpay/keys";
import { demoBarReviews } from "@/lib/reviews/pinned";
import { canonicalSiteOrigin } from "@/lib/siteUrl";
import { sampleStripTone } from "@/lib/stripTone";
import {
  DEMO_CHECKIN_TOKEN,
  templateDemoEvent,
  templateDemoPath,
} from "@/lib/templateSamples";
import { cardPalette } from "@/lib/textColors";
import { NEW_CARD_HREF, templateStartHref } from "@/lib/wizardSteps";
import { TEMPLATES, findTemplate } from "@/templates/registry";

/**
 * A template's live demo: its sample invitation, opened as a guest opens one.
 *
 * What the gallery's "Live demo" button opens. The whole experience is the
 * real one, from the cover to the reply form, over a sample event that is not
 * in the database (lib/templateSamples.ts), so a reply here is answered and
 * sent nowhere, exactly as on the home page's sample at /demo/nikah.
 *
 * Kept out of search results: they are one sample wedding in every look, not
 * pages of their own: the gallery is where a host meets them.
 *
 * On a phone, once the card is open, a bar at the foot of the screen gives
 * the price, "Make this card" and "Explore more designs" (DemoCreateBar),
 * under a line of the pinned reviews. Those are read when the page is built,
 * and it is built again after any admin change to a review
 * (lib/reviews/pinned.ts) and every hour, so that the sample's dates stay
 * ahead of today (lib/sampleDates.ts): it stays a static page.
 * While an offer is on, the strip at the top carries it in a slim line with
 * its countdown (SampleBanner, OfferBar). Whether it is on is decided when the
 * page is built and again, per visit, by the line itself (app/api/offer).
 * Clarity records it (lib/clarity.ts), and the Meta pixel runs here: a
 * PageView, and a ViewContent for the template (lib/metaPixel.ts).
 */

/* Built again at most this often, in seconds: the sample's dates move with the week. */
export const revalidate = 3600;

type DemoParams = { params: Promise<{ templateId: string }> };

export function generateStaticParams(): { templateId: string }[] {
  return TEMPLATES.map((template) => ({ templateId: template.id }));
}

/*
  Every template has one, in the gallery yet or not: a template being built is
  looked at here before it is offered. Any other id is a 404: the page's own
  notFound() below.

  NOT dynamicParams = false, which would say the same, because the pages are
  built again after an admin change to a review (lib/reviews/pinned.ts). On
  Next 15.5 a page of a route with dynamicParams = false whose copy that change
  cleared is taken for an id that was never built: next start answered 404
  for every demo, and kept the 404.
*/

export async function generateMetadata({
  params,
}: DemoParams): Promise<Metadata> {
  const { templateId } = await params;
  const template = findTemplate(templateId);

  if (template === null) {
    return {};
  }

  return {
    title: `${template.name}: sample invitation`,
    description: `A sample invitation in the ${template.name} template. ${template.description}`,
    alternates: { canonical: templateDemoPath(template.id) },
    robots: { index: false, follow: false },
  };
}

export default async function TemplateDemoPage({
  params,
}: DemoParams): Promise<ReactElement> {
  const { templateId } = await params;
  const template = findTemplate(templateId);

  if (template === null) {
    notFound();
  }

  const sample = templateDemoEvent(template);
  /* Its design's music after the cover's tap, as a new card on it has (lib/cards/music.ts). */
  const event = { ...sample, config: await demoCardMusic(sample.config) };
  const ground = cardPalette(event.config.style).background;
  /* A template the gallery does not offer yet cannot be started on: its buttons open the gallery. */
  const startHref = template.listed ? templateStartHref(template.id) : NEW_CARD_HREF;
  /* The strip and the bar in the card's own colours. */
  const tone = sampleStripTone(event.config);
  /*
    The bar's line of pinned reviews (null for none, and no line), and the
    offer over the strip while one is on and payments are set up.
  */
  const [reviews, offer] = await Promise.all([
    demoBarReviews(),
    /*
      liveOffer, not advertisedOffer: read when the page is built, once an
      hour at most, so its coupon is read then and nothing is kept for a
      minute, which would have the page built again every minute.
    */
    razorpayKeyId() !== null ? liveOffer() : Promise.resolve(null),
  ]);

  return (
    <>
      {/* The card's faces asked for at once, as on a guest's link. */}
      <CardFontsEarly fontPairId={event.config.style.fontPairId} language={event.config.language} />
      {/* The card's colour from the first byte, as on a guest's link. */}
      <style>{`html,body{background-color:${ground}}`}</style>
      <SampleBanner
        tone={tone}
        start={{ href: startHref, pricePaise: template.price }}
        offer={offer}
      />
      <SampleExperience
        event={event}
        initialLanguage={event.config.language}
        linkLanguage={null}
        ended={false}
        weather={null}
        inviteUrl={`${canonicalSiteOrigin()}${templateDemoPath(template.id)}`}
        sample={{ checkinToken: DEMO_CHECKIN_TOKEN, clearOf: DEMO_CREATE_BAR_SELECTOR }}
      />
      {/* The page ends the bar's height lower on a phone, so the last of the card scrolls clear of it. */}
      <div aria-hidden="true" style={{ height: "var(--lifafa-foot-h, 0px)" }} />
      <DemoViewContent
        templateId={template.id}
        tier={template.collection}
        pricePaise={template.price}
      />
      <DemoCreateBar
        makeHref={template.listed ? startHref : null}
        exploreHref={NEW_CARD_HREF}
        name={template.name}
        pricePaise={template.price}
        tone={tone}
        reviews={reviews}
      />
    </>
  );
}
