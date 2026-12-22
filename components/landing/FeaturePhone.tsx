import type { ReactElement } from "react";
import { BrushField, BrushWash } from "@/components/landing/Brush";
import FeaturePhoneTour, { type FeatureNote } from "@/components/landing/FeaturePhoneTour";
import { demoPath } from "@/components/landing/PremiumShowcase";
import { EYEBROW, SECTION_HEADING, SECTION_LEAD, SECTION_X, SECTION_Y } from "@/components/landing/styles";
import { PREMIUM_PRICE_PAISE, TRADITIONS_PRICE_PAISE, formatPrice } from "@/lib/pricing";

/** The design the phone shows, and the live demo its link opens. */
const DEMO_TEMPLATE = "emerald-shahi";

/*
  The screens behind the notes (public/landing/feature-phone): the Emerald
  Shahi demo at 390x844, opened and scrolled as a guest would (01 to 06), a
  made-up host's dashboard with made-up replies (07), and a made-up paid card
  with its music button, a yes reply's pass and its PDF button (08). Every
  name on them is the sample's or invented. The band is the strip over each
  screen where a phone's status bar is, in the colour of the page under it.
*/
const CARD_GROUND = "#112b1a";
const DASHBOARD_GROUND = "#f2ebdc";

const NOTES: readonly FeatureNote[] = [
  {
    id: "opening",
    title: "Opens like a real invitation",
    short: "The opening",
    line: "Your guests tap, and the envelope, the palace doors or the veil opens on their phone.",
    src: "/landing/feature-phone/01-opening.webp",
    alt: "The invitation's cover: a green velvet envelope with a gold wax seal, and Tap the seal to open.",
    ground: CARD_GROUND,
  },
  {
    id: "names",
    title: "Your names, in Hindi or English",
    short: "Your names",
    line: "Names and families in the design's own lettering. Guests switch language in one tap.",
    src: "/landing/feature-phone/02-names.webp",
    alt: "The invitation open: Aarav Sharma and Meera Iyer in a gold arch, with English and हिंदी at the top.",
    ground: CARD_GROUND,
  },
  {
    id: "functions",
    title: "Every function on one card",
    short: "Every function",
    line: "Haldi, mehndi, sangeet, wedding and reception, each with its own date, time and venue.",
    src: "/landing/feature-phone/03-functions.webp",
    alt: "The celebrations: Haldi on 11 December at 10 AM at the Sharma Residence, then Sangeet at 7 PM.",
    ground: CARD_GROUND,
  },
  {
    id: "date",
    title: "The date, with a countdown",
    short: "Date and countdown",
    line: "Add to calendar in one tap, and a countdown to the big day.",
    src: "/landing/feature-phone/04-date.webp",
    alt: "Save the Date, 12 December 2026 at 7:30 PM, Add to my calendar, and the days, hours, minutes and seconds to go.",
    ground: CARD_GROUND,
  },
  {
    id: "venue",
    title: "Venue with Google Maps",
    short: "Venue and maps",
    line: "Guests open directions straight from the card.",
    src: "/landing/feature-phone/05-venue.webp",
    alt: "The venues: a tab for each function, the Haldi venue's address and a View on map button.",
    ground: CARD_GROUND,
  },
  {
    id: "rsvp",
    title: "RSVP with headcount",
    short: "RSVP and headcount",
    line: "Guests reply yes, maybe or no, and say how many people are coming.",
    src: "/landing/feature-phone/06-rsvp.webp",
    alt: "The reply form: Yes, I'll be there chosen, 3 people coming, a name, a phone number and a message for the hosts.",
    ground: CARD_GROUND,
  },
  {
    id: "guest-list",
    title: "Your live guest list",
    short: "Live guest list",
    line: "Every reply and the real headcount on your dashboard. Download the list for your caterer.",
    src: "/landing/feature-phone/07-guest-list.webp",
    alt: "The host's dashboard: Export CSV, an expected headcount of 23, 8 accepted, 1 declined, 2 maybe, and the first reply.",
    ground: DASHBOARD_GROUND,
  },
  {
    id: "extras",
    title: "Music, PDF and a guest pass",
    short: "Music, PDF and pass",
    line: "Background music, a PDF copy to keep, and a QR pass for check-in if you want it.",
    src: "/landing/feature-phone/08-extras.webp",
    alt: "A guest's entry pass with its QR code and Save my pass, the music button in the corner, and Save as PDF below.",
    ground: CARD_GROUND,
  },
];

/** The id an in-page link can lead to. */
export const FEATURE_PHONE_ID = "everything-on-one-card";

/**
 * "Everything on one card", under the Premium carousel: a real card on a
 * phone the visitor scrolls inside, with a numbered note for each part of it
 * (FeaturePhoneTour). A server component; the tour runs in the browser.
 */
export default function FeaturePhone(): ReactElement {
  return (
    <section
      id={FEATURE_PHONE_ID}
      aria-labelledby="feature-phone-heading"
      className={`${SECTION_Y} isolate scroll-mt-24 sm:scroll-mt-16`}
    >
      {/* A little gold low behind the phone. */}
      <BrushField>
        <BrushWash
          tone="gold"
          opacity={0.2}
          className="top-[34%] right-[-30%] aspect-square w-[110vw] max-w-[40rem] lg:top-[22%] lg:right-[4%]"
        />
      </BrushField>

      <div className={`${SECTION_X} text-center`}>
        <p className={EYEBROW}>One card, everything included</p>
        <h2 id="feature-phone-heading" className={`mt-3 ${SECTION_HEADING}`}>
          Everything your guests need, on one card
        </h2>
        <p className={`mx-auto mt-4 max-w-[34rem] ${SECTION_LEAD}`}>
          Scroll inside the phone. Every part is included in{" "}
          {formatPrice(TRADITIONS_PRICE_PAISE)} and {formatPrice(PREMIUM_PRICE_PAISE)}, with no
          add-on charges.
        </p>
      </div>

      <FeaturePhoneTour notes={NOTES} demoHref={demoPath(DEMO_TEMPLATE)} />
    </section>
  );
}
