"use client";

import { createContext, useContext, useEffect, type ReactElement, type ReactNode } from "react";
import GalleryOfferBar from "@/components/offers/GalleryOffer";
import { useOfferLeft } from "@/hooks/useOfferCountdown";
import { clarityEvent } from "@/lib/clarity";
import type { OfferBanner } from "@/lib/offers";
import { formatOfferClock, PERSONAL_OFFER_LIFETIME_MS, type PersonalOfferBanner } from "@/lib/personalOffer";

/**
 * The personal offer's slim bar: "Your personal offer: 16% off with code
 * RAHUL1642. Ends in 59:12", over /create (every step), the dashboard and the
 * payment step, while the account's code is on (lib/personalOffer.ts).
 *
 * Drawn only when the server has handed it an offer (lib/coupons/personal.ts),
 * in the page's HTML: the countdown's numbers come into a space kept for them
 * once the page has run, on the server's clock, ticking each second
 * (hooks/useOfferCountdown.ts, as the WEDDING8 countdown). At zero the bar goes
 * and stays gone.
 *
 * The same marigold row as the WEDDING8 bar over the gallery
 * (components/offers/GalleryOffer.tsx). On a narrow phone the line wraps
 * rather than cutting off the code or the time; "Ends in" and the time stay
 * together.
 */

/** Codes whose Clarity events have been sent from this page, so each goes once. */
const sent = new Set<string>();

/** Sends a personal offer's Clarity event once per page for its code. */
export function personalOfferEvent(
  name: "personal_offer_applied" | "personal_offer_expired",
  code: string,
): void {
  const key = `${name}:${code}`;

  if (!sent.has(key)) {
    sent.add(key);
    clarityEvent(name);
  }
}

/** The inner width the wizard's own rows use, which /create's pages share. */
const WIZARD_INNER = "mx-auto max-w-6xl px-4 py-1.5 sm:px-12 lg:px-[5.5rem] xl:px-8";

export default function PersonalOfferBar({
  offer,
  inner = WIZARD_INNER,
}: {
  offer: PersonalOfferBanner;
  /** The row's inner width and padding, to line up with the page under it. */
  inner?: string;
}): ReactElement | null {
  const left = useOfferLeft(offer);

  useEffect(() => {
    if (left === 0) {
      personalOfferEvent("personal_offer_expired", offer.code);
    }
  }, [left, offer.code]);

  if (left === 0) {
    return null;
  }

  return (
    <div data-personal-offer="" className="border-b border-[var(--lifafa-marigold)]/30 bg-[var(--lifafa-ink-raised)]">
      <div className={inner}>
        <p className="text-[0.75rem] leading-5 text-pretty text-[var(--lifafa-cream)]">
          Your personal offer: {offer.percent}% off with code{" "}
          <span className="font-semibold tracking-wide text-[var(--strip-highlight,var(--lifafa-marigold))]">
            {offer.code}
          </span>
          .{" "}
          <span className="whitespace-nowrap">
            Ends in{" "}
            {/* role="timer": read when asked for, never announced at every tick. Room for "59:59" before it has numbers. */}
            <span role="timer" className="inline-block min-w-[2.75rem] font-semibold tabular-nums">
              {/* Never more than the offer's own hour: the page's guess at the server's time can lag it by the network's delay. */}
              {left === null ? "" : formatOfferClock(Math.min(left, PERSONAL_OFFER_LIFETIME_MS - 1))}
            </span>
          </span>
        </p>
      </div>
    </div>
  );
}

/* ───────────────────────────── /create ───────────────────────────── */

const PersonalOfferContext = createContext<PersonalOfferBanner | null>(null);

/** /create's personal offer, decided by the server for this request (app/create/page.tsx), for the wizard. */
export function PersonalOfferProvider({
  value,
  children,
}: {
  value: PersonalOfferBanner | null;
  children: ReactNode;
}): ReactElement {
  return <PersonalOfferContext.Provider value={value}>{children}</PersonalOfferContext.Provider>;
}

export function usePersonalOffer(): PersonalOfferBanner | null {
  return useContext(PersonalOfferContext);
}

/**
 * The rows over /create's steps: the personal offer's bar while it is on, and
 * WEDDING8's over the gallery (GalleryOfferBar) only when there is no personal
 * offer or once it has ended, so the two never show at once. Its own component,
 * so the second-by-second count re-renders these rows and not the wizard.
 */
export function CreateOfferBars({
  personal,
  gallery,
}: {
  personal: PersonalOfferBanner | null;
  /** WEDDING8, where the page shows it (the gallery); null elsewhere. */
  gallery: OfferBanner | null;
}): ReactElement {
  const left = useOfferLeft(personal);
  const personalOn = personal !== null && left !== 0;

  return (
    <>
      {personal !== null ? <PersonalOfferBar offer={personal} /> : null}
      {gallery !== null && !personalOn ? <GalleryOfferBar offer={gallery} /> : null}
    </>
  );
}
