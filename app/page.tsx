import type { Metadata } from "next";
import type { ReactElement, ReactNode } from "react";
import MetaPixelNoscript from "@/components/analytics/MetaPixelNoscript";
import RememberAdParams from "@/components/browser/RememberAdParams";
import BrushReveal from "@/components/landing/BrushReveal";
import CallToAction from "@/components/landing/CallToAction";
import Comparison from "@/components/landing/Comparison";
import Faq from "@/components/landing/Faq";
import FeaturePhone from "@/components/landing/FeaturePhone";
import Features from "@/components/landing/Features";
import FollowInstagram from "@/components/landing/FollowInstagram";
import HelpFooter from "@/components/landing/HelpFooter";
import HelpWidget from "@/components/help/HelpWidget";
import Hero from "@/components/landing/Hero";
import HowItWorks from "@/components/landing/HowItWorks";
import LandingHeader from "@/components/landing/LandingHeader";
import PremiumShowcase, { demoPath } from "@/components/landing/PremiumShowcase";
import Pricing from "@/components/landing/Pricing";
import Reviews from "@/components/landing/Reviews";
import SectionRule from "@/components/landing/SectionRule";
import SideStrips from "@/components/landing/SideStrips";
import VideoGuide from "@/components/landing/VideoGuide";
import { paperDisplay, paperSans } from "@/components/theme/fonts";
import { LOWEST_PRICE_PAISE, formatPrice } from "@/lib/pricing";
import { listedPremium } from "@/templates/premium";
import { marketingShare } from "@/lib/shareImage";

/*
  The one address this page should be indexed under: the site answers on two
  hosts, and this names which. Relative, so the metadataBase in app/layout.tsx
  resolves it. The title is absolute: this page is the brand's own.
*/
const TITLE = "Lifafa | Wedding invitations that tell you who is coming";
const DESCRIPTION = `Digital wedding invitations that tell you who is coming. Choose a design, add your details, share one link on WhatsApp and see every reply and your headcount in one place. From ${formatPrice(LOWEST_PRICE_PAISE)} per event.`;

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  /* The brand's link preview; see lib/shareImage.ts for why it is set per page. */
  ...marketingShare(TITLE, DESCRIPTION, "/"),
};

/** A group of sections, each kept `relative` for the washes and ornaments placed inside it. */
function Band({ children }: { children: ReactNode }): ReactElement {
  return <div className="relative [&>section]:relative">{children}</div>;
}

/**
 * The landing page, light and editorial (DESIGN.md at the repo root), for a
 * host arriving on a phone from an ad: what Lifafa is and the two ways on,
 * the Premium designs opening on a phone, everything one card includes on a
 * phone to scroll, the video guide, how it works, how it compares, what it
 * does, what families say (when there are reviews to show), the price, six
 * questions, Instagram and a last way in.
 *
 * Built to be light on a slow connection. Every section is a server component
 * except the two carousels and the phone to scroll, so the page is in the
 * HTML and the first screen is text alone: it paints without waiting for a
 * picture or a video. The reviews are read when the page is built or
 * refreshed after a change (lib/reviews/read.ts), never by the browser, so
 * the page stays static. Only the centred slide's video is ever fetched, and
 * only once the carousel is near; the phone's screens wait the same way; the
 * guide's videos are on YouTube, behind plain links.
 */
export default function Page() {
  /* The hero's live demo: the first premium design the gallery lists. */
  const first = listedPremium()[0];
  const demoHref = first === undefined ? "/demo/nikah" : demoPath(first.id);

  return (
    /*
      The header is a sibling of <main>: it is site navigation, not part of
      the page's content. The wrapper carries the light theme and the landing
      page's own Manrope; see `.lifafa-paper` in globals.css. One pair of vine
      strips runs the whole page, behind everything in the wrapper's own
      stacking context (isolate); overflow-x clip keeps them from ever
      widening the page.
    */
    <div className={`lifafa-paper ${paperSans.variable} ${paperDisplay.variable} relative isolate overflow-x-clip`}>
      {/* The page's ivory from the first byte, so an overscroll never shows the product's dark ink. */}
      <style>{"html,body{background-color:#f6efe0}"}</style>
      <SideStrips />
      <LandingHeader />
      <main>
        <Band>
          <Hero demoHref={demoHref} />
          <PremiumShowcase />
          <SectionRule />
          <FeaturePhone />
          <SectionRule />
          <VideoGuide />
        </Band>
        <SectionRule />
        <Band>
          <HowItWorks />
        </Band>
        <SectionRule />
        <Band>
          <Comparison />
        </Band>
        <SectionRule />
        <Band>
          <Features />
        </Band>
        {/* Its own SectionRule and band, or nothing when there is no review to show. */}
        <Reviews />
        <SectionRule />
        <Band>
          <Pricing />
        </Band>
        <SectionRule />
        <Band>
          <Faq />
        </Band>
        <SectionRule />
        <Band>
          <FollowInstagram />
        </Band>
        <CallToAction />
      </main>
      <HelpFooter />
      <HelpWidget page="home" />
      {/* Keeps the ad's tags in Instagram's and Facebook's browsers; renders nothing. */}
      <RememberAdParams />
      {/* Shows the brush washes once each as they come into view. Renders nothing. */}
      <BrushReveal />
      <MetaPixelNoscript />
    </div>
  );
}
