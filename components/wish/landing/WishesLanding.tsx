import type { ReactElement, ReactNode } from "react";
import Link from "next/link";
import MetaPixelNoscript from "@/components/analytics/MetaPixelNoscript";
import WishViewContent from "@/components/analytics/WishViewContent";
import { BrushField, BrushWash } from "@/components/landing/Brush";
import BrushReveal from "@/components/landing/BrushReveal";
import HelpFooter from "@/components/landing/HelpFooter";
import LandingHeader from "@/components/landing/LandingHeader";
import LinkPending from "@/components/landing/LinkPending";
import SectionRule from "@/components/landing/SectionRule";
import {
  CARD,
  EYEBROW,
  ON_EMERALD_BUTTON,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
  SECTION_HEADING,
  SECTION_LEAD,
  SECTION_X,
  SECTION_Y,
} from "@/components/landing/styles";
import { paperDisplay, paperSans } from "@/components/theme/fonts";
import { WISH_PRICE_PAISE, formatPriceRs } from "@/lib/pricing";

/** "Rs 149": "Rs", not the rupee sign, as lib/pricing.ts's formatPriceRs says. */
const PRICE = formatPriceRs(WISH_PRICE_PAISE);

const CREATE_HREF = "/wishes/create";
const DEMO_HREF = "/wishes/demo";

const LINK =
  "font-semibold text-[var(--paper-emerald)] underline decoration-[var(--paper-gold)] underline-offset-4 hover:decoration-[var(--paper-emerald)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--paper-emerald)]";

/** One of the wish's screens, photographed from /wishes/demo at 360 px (public/wishes/landing/). ?v= goes up when one is retaken: a browser keeps them a week. */
interface Screen {
  src: string;
  width: number;
  height: number;
}

const OPENING: Screen = { src: "/wishes/landing/opening.webp?v=2", width: 540, height: 1080 };

/**
 * A screen of the wish in a phone's frame. Its box keeps the screen's shape
 * before the picture arrives, so nothing moves when it does. `eager` for the
 * first screen's; the rest wait until they are near (BrushReveal moves
 * data-src to src), as a lazy image this far down is otherwise fetched at once
 * on a phone, beside the hero.
 */
function Phone({ screen, alt, eager = false, className = "" }: { screen: Screen; alt: string; eager?: boolean; className?: string }): ReactElement {
  const image = "h-full w-full object-cover object-top";

  return (
    <div
      className={`aspect-[1/2] overflow-hidden rounded-[1.5rem] border-[5px] border-[var(--paper-ink)] bg-[#2b0a17] shadow-[0_18px_36px_-20px_rgba(30,27,24,0.6)] ${className}`}
    >
      {eager ? (
        <img src={screen.src} alt={alt} width={screen.width} height={screen.height} fetchPriority="high" decoding="async" className={image} />
      ) : (
        <>
          <img data-src={screen.src} data-defer="" alt={alt} width={screen.width} height={screen.height} loading="lazy" decoding="async" className={image} />
          <noscript>
            <img src={screen.src} alt={alt} width={screen.width} height={screen.height} loading="lazy" className={image} />
          </noscript>
        </>
      )}
    </div>
  );
}

/* ── The first screen ─────────────────────────────────────────────────── */

function Hero(): ReactElement {
  return (
    <section aria-labelledby="wishes-heading" className={`${SECTION_X} isolate pt-28 pb-16 sm:pt-32 lg:pt-36 lg:pb-24`}>
      <BrushField>
        <BrushWash
          tone="blush"
          opacity={0.3}
          className="top-16 left-[-14%] aspect-square w-[80vw] max-w-[30rem] sm:left-[4%] lg:left-[6%]"
        />
        <BrushWash
          tone="gold"
          opacity={0.26}
          className="right-[-12%] bottom-10 aspect-square w-[50vw] max-w-[18rem] lg:right-[10%]"
        />
      </BrushField>

      <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-20">
        <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
          <p className={`flex items-center gap-3 ${EYEBROW}`}>
            <span aria-hidden="true" className="h-px w-8 bg-[var(--paper-gold)]" />
            Birthday wishes
            <span aria-hidden="true" className="h-px w-8 bg-[var(--paper-gold)] lg:hidden" />
          </p>

          <h1
            id="wishes-heading"
            className="mt-6 font-[family-name:var(--paper-display)] text-[clamp(2.375rem,9vw,4rem)] leading-[1.06] font-semibold tracking-[-0.025em] text-balance text-[var(--paper-ink)]"
          >
            A birthday surprise they open with one tap
          </h1>

          <p className="mt-6 max-w-[34rem] text-[1.0625rem] leading-[1.6] text-pretty text-[var(--paper-muted)] sm:text-xl">
            Photos, reasons they matter to you and a letter, in one private link. {PRICE}, one-time.
          </p>

          <div className="mt-9 flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row">
            <Link href={CREATE_HREF} prefetch={false} className={`w-full sm:w-auto ${PRIMARY_BUTTON}`}>
              <LinkPending>Make yours</LinkPending>
            </Link>
            <Link href={DEMO_HREF} prefetch={false} className={`w-full sm:w-auto ${SECONDARY_BUTTON}`}>
              See a sample
            </Link>
          </div>

          <p className="mt-5 text-sm font-medium text-[var(--paper-muted)]">
            Opens in their phone&apos;s browser. Nothing to install.
          </p>
        </div>

        <Phone
          screen={OPENING}
          alt="The first screen of a birthday wish: a bow and arrow aimed at a heart, under a night sky"
          eager
          className="mx-auto w-[14rem] sm:w-[15rem] lg:w-[17rem]"
        />
      </div>
    </section>
  );
}

/* ── How it works ─────────────────────────────────────────────────────── */

const STEPS: readonly { title: string; copy: string }[] = [
  {
    title: "Make it",
    copy: "Add their name, up to six photos, the reasons they matter to you and a letter, then choose a look and the music. You can start without an account and sign in to save.",
  },
  {
    title: `Pay ${PRICE}`,
    copy: "One payment for the wish, by UPI, card or net banking through Razorpay. There is no subscription and nothing to pay later.",
  },
  {
    title: "Send it on WhatsApp",
    copy: "You get one private link to send. They open it in their phone's browser, with nothing to install and nothing to sign up for.",
  },
];

function HowItWorks(): ReactElement {
  return (
    <section aria-labelledby="wishes-how-heading" className={`${SECTION_X} ${SECTION_Y}`}>
      <div className="mx-auto max-w-[70rem]">
        <div className="text-center">
          <p className={EYEBROW}>How it works</p>
          <h2 id="wishes-how-heading" className={`mt-3 ${SECTION_HEADING}`}>
            Three steps to their surprise
          </h2>
        </div>

        <ol role="list" className="mt-10 grid list-none gap-4 sm:gap-5 lg:mt-14 lg:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className={`${CARD} flex flex-col p-6 lg:p-8`}>
              <span
                aria-hidden="true"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--paper-gold)] font-[family-name:var(--paper-display)] text-lg font-semibold text-[var(--paper-gold-ink)]"
              >
                {index + 1}
              </span>
              <p className={`mt-5 ${EYEBROW}`}>Step {index + 1}</p>
              <h3 className="mt-2 font-[family-name:var(--paper-display)] text-xl leading-snug font-semibold text-[var(--paper-ink)] lg:text-2xl">
                {step.title}
              </h3>
              <p className="mt-2 text-base leading-[1.6] text-[var(--paper-muted)]">{step.copy}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ── What they will see ───────────────────────────────────────────────── */

const SCENES: readonly { title: string; copy: string; screen: Screen; alt: string }[] = [
  {
    title: "A bow and arrow",
    copy: "They pull the arrow back and let go, or just tap, and the wish opens.",
    screen: OPENING,
    alt: "A bow and arrow aimed at a heart",
  },
  {
    title: "Candles to blow out",
    copy: "A cake with five candles. Each tap on a flame blows one out.",
    screen: { src: "/wishes/landing/candles.webp?v=2", width: 420, height: 840 },
    alt: "A birthday cake with five lit candles",
  },
  {
    title: "Memory stars",
    copy: "A star for each of your photos. Each one opens as a polaroid with your caption.",
    screen: { src: "/wishes/landing/memories.webp?v=2", width: 420, height: 840 },
    alt: "A photo opened from a star, as a polaroid with a caption",
  },
  {
    title: "Lanterns",
    copy: "A lantern for each reason they matter to you. Let one go and its reason appears.",
    screen: { src: "/wishes/landing/lanterns.webp?v=2", width: 420, height: 840 },
    alt: "A lantern rising, with a reason written under the heading",
  },
  {
    title: "Your letter",
    copy: "An envelope with a wax seal. It opens and your letter writes itself out.",
    screen: { src: "/wishes/landing/letter.webp?v=2", width: 420, height: 840 },
    alt: "A handwritten birthday letter",
  },
  {
    title: "The finale",
    copy: "Happy Birthday with confetti, where they can choose a reaction or write you a reply.",
    screen: { src: "/wishes/landing/finale.webp?v=2", width: 420, height: 840 },
    alt: "Happy Birthday with confetti, reaction buttons and a reply box",
  },
];

function WhatTheySee(): ReactElement {
  return (
    <section aria-labelledby="wishes-see-heading" className={`${SECTION_X} ${SECTION_Y} isolate`}>
      <BrushField>
        <BrushWash
          tone="blush"
          opacity={0.15}
          className="top-[-4rem] right-[-18%] aspect-square w-[75vw] max-w-[28rem] lg:right-[-4%]"
        />
      </BrushField>
      <div className="mx-auto max-w-5xl">
        <div className="text-center">
          <p className={EYEBROW}>What they will see</p>
          <h2 id="wishes-see-heading" className={`mt-3 ${SECTION_HEADING}`}>
            Six moments, one after another
          </h2>
          <p className={`mx-auto mt-4 max-w-[36rem] ${SECTION_LEAD}`}>
            Each one waits for their tap, with music if they keep the sound on. No photos or reasons? Those
            moments are simply left out.
          </p>
        </div>

        {/* Without script the deferred copies stay empty; the noscript ones show instead. */}
        <noscript>
          <style>{"img[data-defer]{display:none}"}</style>
        </noscript>

        <ul role="list" className="mt-10 grid list-none grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 sm:gap-x-6 lg:mt-14 lg:gap-x-10">
          {SCENES.map((scene) => (
            <li key={scene.title} className="flex min-w-0 flex-col">
              <Phone screen={scene.screen} alt={scene.alt} className="mx-auto w-full max-w-[12.5rem]" />
              <h3 className="mt-4 font-[family-name:var(--paper-display)] text-lg leading-snug font-semibold text-[var(--paper-ink)] sm:text-xl">
                {scene.title}
              </h3>
              <p className="mt-1 text-sm leading-[1.55] text-[var(--paper-muted)] sm:text-base">{scene.copy}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ── Midnight, and privacy ────────────────────────────────────────────── */

function MoonIcon(): ReactElement {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
    </svg>
  );
}

function LockIcon(): ReactElement {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3" />
    </svg>
  );
}

function Promises(): ReactElement {
  const items: readonly { icon: ReactElement; title: string; copy: ReactNode }[] = [
    {
      icon: <MoonIcon />,
      title: "Locked until midnight on their birthday",
      copy: "Add their birthday and the link opens at 12 midnight India time, as the day begins. Before that it shows a countdown, with a way to peek if they cannot wait. With no date, it opens as soon as it is paid for.",
    },
    {
      icon: <LockIcon />,
      title: "Your photos stay private",
      copy: "Only people you send the link to can open it. Photos are kept in private storage and shown through addresses that expire, the link is kept out of search engines, and its preview in a chat shows no names, photos or dates.",
    },
  ];

  return (
    <section aria-labelledby="wishes-promises-heading" className={`${SECTION_X} ${SECTION_Y}`}>
      <div className="mx-auto max-w-[70rem]">
        <h2 id="wishes-promises-heading" className="sr-only">
          When it opens, and who can see it
        </h2>
        <ul role="list" className="grid list-none gap-4 sm:gap-5 lg:grid-cols-2">
          {items.map((item) => (
            <li key={item.title} className={`${CARD} p-6 lg:p-8`}>
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--paper-emerald)] text-[var(--paper-washi)]">
                {item.icon}
              </span>
              <h3 className="mt-5 font-[family-name:var(--paper-display)] text-xl leading-snug font-semibold text-[var(--paper-ink)] lg:text-2xl">
                {item.title}
              </h3>
              <p className="mt-2 text-base leading-[1.6] text-[var(--paper-muted)]">{item.copy}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ── Questions ────────────────────────────────────────────────────────── */

/*
  Every answer is a rule already stated on the policy pages (app/terms and
  app/refunds) or kept by the code (lib/wish/wish.ts's wishUnlockAt, the
  noindex on /w). Change those first, then these.
*/
const QUESTIONS: readonly { question: string; answer: ReactNode }[] = [
  {
    question: "How much does it cost?",
    answer: `${PRICE} for one wish, paid once. There is no subscription and nothing more to pay later.`,
  },
  {
    question: "Who can see it?",
    answer:
      "Only the people you send the link to. Until you pay, only you can open it, signed in. It is never listed or shown in search results, and a preview of the link in a chat shows no names, photos or dates.",
  },
  {
    question: "Can I edit it after paying?",
    answer: "Yes. Change the words, photos, look or music whenever you like, and the link stays the same.",
  },
  {
    question: "When does it open?",
    answer:
      "At 12 midnight India time on the birthday you add, as the day begins. Before that the link shows a countdown and lets them peek early. With no date, it opens as soon as you have paid.",
  },
  {
    question: "Do they need an app?",
    answer: "No. The wish opens in their phone's browser from the link. There is nothing to install and nothing to sign up for.",
  },
  {
    question: "Can I get a refund?",
    answer: (
      <>
        Yes, in full, if you ask within 48 hours of paying and the link has not been opened yet. After that we
        refund only if something fails on our side and we cannot fix it. The details are in our{" "}
        <Link href="/refunds" prefetch={false} className={LINK}>
          refund policy
        </Link>
        .
      </>
    ),
  },
];

/** The questions, each closed until opened: native details and summary, as on the home page (components/landing/Faq.tsx). */
function Questions(): ReactElement {
  return (
    <section aria-labelledby="wishes-faq-heading" className={`${SECTION_X} ${SECTION_Y}`}>
      <div className="mx-auto max-w-[46rem]">
        <div className="text-center">
          <p className={EYEBROW}>Questions</p>
          <h2 id="wishes-faq-heading" className={`mt-3 ${SECTION_HEADING}`}>
            Before you make one
          </h2>
        </div>

        <div className="mt-10 overflow-hidden rounded-3xl border border-[var(--paper-hairline)] bg-[var(--paper-card)] lg:mt-14">
          {QUESTIONS.map((item) => (
            <details key={item.question} className="group border-b border-[var(--paper-hairline)] last:border-b-0">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-6 px-5 py-4 text-left text-base leading-snug font-semibold text-[var(--paper-ink)] transition-colors duration-200 hover:text-[var(--paper-emerald)] focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[var(--paper-emerald)] sm:px-7 sm:text-lg [&::-webkit-details-marker]:hidden">
                <span>{item.question}</span>
                <span
                  aria-hidden="true"
                  className="relative h-3.5 w-3.5 shrink-0 text-[var(--paper-gold-ink)] transition-transform duration-200 ease-out group-open:rotate-45 motion-reduce:transition-none before:absolute before:top-1/2 before:left-0 before:h-[1.5px] before:w-full before:-translate-y-1/2 before:rounded-full before:bg-current before:content-[''] after:absolute after:top-0 after:left-1/2 after:h-full after:w-[1.5px] after:-translate-x-1/2 after:rounded-full after:bg-current after:content-['']"
                />
              </summary>
              <p className="max-w-[60ch] px-5 pb-5 text-base leading-[1.6] text-[var(--paper-muted)] sm:px-7">{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── The last word ────────────────────────────────────────────────────── */

function Closing(): ReactElement {
  return (
    <section
      aria-labelledby="wishes-closing-heading"
      className="relative isolate bg-[var(--paper-emerald)] px-5 py-20 text-center sm:px-14 lg:py-28"
    >
      <BrushField>
        <BrushWash
          tone="gold"
          opacity={0.14}
          className="top-[-20%] left-[-16%] aspect-square w-[90vw] max-w-[36rem] lg:left-[8%]"
        />
      </BrushField>
      <div className="mx-auto flex max-w-2xl flex-col items-center">
        <h2
          id="wishes-closing-heading"
          className="font-[family-name:var(--paper-display)] text-[clamp(2rem,7vw,3.25rem)] leading-[1.1] font-semibold tracking-[-0.02em] text-balance text-[var(--paper-washi)]"
        >
          Make their birthday start with a surprise
        </h2>
        <p className="mt-4 max-w-[32rem] text-base leading-[1.6] text-pretty text-[var(--paper-gold-soft)] sm:text-lg">
          Your photos, your reasons and your letter, in one link they open with a tap.
        </p>
        <Link href={CREATE_HREF} prefetch={false} className={`mt-9 ${ON_EMERALD_BUTTON}`}>
          <LinkPending>Make yours</LinkPending>
        </Link>
        <Link
          href={DEMO_HREF}
          prefetch={false}
          className="mt-4 inline-flex min-h-11 items-center rounded px-1 text-base font-semibold text-[var(--paper-washi)] underline decoration-[var(--paper-gold)] underline-offset-[5px] hover:decoration-[var(--paper-washi)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--paper-gold-soft)]"
        >
          See a sample first
        </Link>
        <p className="mt-4 text-sm text-[var(--paper-gold-soft)]">{PRICE} per wish. One-time payment.</p>
      </div>
    </section>
  );
}

/**
 * /wishes, the birthday wishes landing page, light and editorial like the home
 * page (DESIGN.md): the headline and the two ways on (make one, see the
 * sample), how it works, the six moments the birthday person sees, the
 * midnight lock and privacy, six questions, and a last way in.
 *
 * Server components throughout, so every word is in the HTML. The first
 * screen's one picture is the wish's own first screen (17 KB); the six below
 * it are fetched only when near (BrushReveal). The WhatsApp help button shows
 * here (components/help/WhatsAppFloat.tsx), Clarity and the Meta Pixel run
 * (lib/clarity.ts, lib/metaPixel.ts), and ViewContent says birthday_wish.
 */
export default function WishesLanding(): ReactElement {
  return (
    <div className={`lifafa-paper ${paperSans.variable} ${paperDisplay.variable} relative isolate overflow-x-clip`}>
      {/* The page's ivory from the first byte, so an overscroll never shows the product's dark ink. */}
      <style>{"html,body{background-color:#f6efe0}"}</style>
      <LandingHeader wishesEntry={false} />
      <main>
        <Hero />
        <SectionRule />
        <HowItWorks />
        <SectionRule />
        <WhatTheySee />
        <SectionRule />
        <Promises />
        <SectionRule />
        <Questions />
        <Closing />
      </main>
      <HelpFooter />
      {/* Shows the brush washes and loads the deferred pictures. Renders nothing. */}
      <BrushReveal />
      <WishViewContent pricePaise={WISH_PRICE_PAISE} />
      <MetaPixelNoscript />
    </div>
  );
}
