import type { Metadata } from "next";
import type { ReactElement } from "react";
import CardFontsEarly from "@/components/invite/CardFontsEarly";
import SampleBanner from "@/components/invite/SampleBanner";
import SampleExperience from "@/components/invite/SampleExperience";
import { demoCardMusic } from "@/lib/cards/music";
import {
  DEMO_CHECKIN_TOKEN,
  DEMO_NIKAH,
  DEMO_NIKAH_GROUND,
  DEMO_NIKAH_PATH,
  demoNikah,
} from "@/lib/demoCards";
import { canonicalSiteOrigin } from "@/lib/siteUrl";
import { sampleStripTone } from "@/lib/stripTone";

/**
 * The sample invitation, opened whole.
 *
 * Exactly what a guest's link shows, drawn by the same component from the
 * same shape of event: the curtain, its film and its light, then the card
 * with everything on it moving, and the reply form under it. The event is the
 * one in lib/demoCards.ts and no other, so the page is built once and served
 * to everyone. The one thing read for it is its design's music (Classic's,
 * lib/cards/music.ts), as it is built, and it is built again after each save
 * of /admin/cards, and every hour, so its dates stay ahead of today
 * (lib/sampleDates.ts).
 *
 * A reply is answered as a real one is, pass and all, and goes nowhere: see
 * `sample` on InviteExperience.
 *
 * Indexed, on purpose. It is the product, shown working, and a page somebody
 * searching for a Nikah invitation should be able to land on.
 */

const TITLE = "Sample Nikah invitation: Ayaan Siddiqui & Zoya Rizvi";
const DESCRIPTION =
  "Open a sample digital Nikah invitation made with Lifafa: a curtain reveal, Bismillah and dua, the couple, a countdown, the venue with directions, every function and a reply form.";

/* Built again at most this often, in seconds: its dates move with the week. */
export const revalidate = 3600;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: DEMO_NIKAH_PATH },
  openGraph: {
    type: "website",
    title: TITLE,
    description: DESCRIPTION,
    url: DEMO_NIKAH_PATH,
  },
};

export default async function DemoNikahPage(): Promise<ReactElement> {
  const { language } = DEMO_NIKAH.config;
  /* Its design's music after the cover's tap, as a guest's card has. */
  const event = { ...demoNikah(), config: await demoCardMusic(DEMO_NIKAH.config) };

  return (
    <>
      {/* The card's faces asked for at once, as on a guest's link. */}
      <CardFontsEarly fontPairId={DEMO_NIKAH.config.style.fontPairId} language={language} />
      {/* The card's colour from the first byte, as on a guest's link; see app/i/[inviteCode]/page.tsx. */}
      <style>{`html,body{background-color:${DEMO_NIKAH_GROUND}}`}</style>
      <SampleBanner tone={sampleStripTone(DEMO_NIKAH.config)} />
      <SampleExperience
        event={event}
        initialLanguage={language}
        linkLanguage={null}
        /* A sample has no day to be over after: its replies never close. */
        ended={false}
        weather={null}
        inviteUrl={`${canonicalSiteOrigin()}${DEMO_NIKAH_PATH}`}
        sample={{ checkinToken: DEMO_CHECKIN_TOKEN }}
      />
    </>
  );
}
