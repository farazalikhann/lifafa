"use client";

import { useEffect, useState, type ReactElement } from "react";
import { useOfferCountdown } from "@/hooks/useOfferCountdown";
import { formatTimeLeft, type OfferBanner } from "@/lib/offers";

/**
 * The offer, in one slim line: "8% off with code WEDDING8. Ends in 6d 10h 15m".
 * Over the gallery (components/wizard/GalleryFirstScreen.tsx and the wizard's
 * own gallery) and in the strip over a live demo (components/invite/SampleBanner.tsx).
 *
 * Drawn only when the server has handed it an offer (lib/coupons/offer.ts),
 * in the page's HTML, one line high from the first paint: the countdown's
 * numbers come into that line once the page has run, so nothing under it
 * moves (hooks/useOfferCountdown.ts). At the end it goes, and stays gone.
 *
 * `confirm`, for the live demos: they are pages built ahead (every hour, see
 * app/demo/[templateId]/page.tsx), so whether the offer is still on, and the
 * server's time to count from, are asked of the server again for this visit
 * (app/api/offer/route.ts), once the page has loaded and gone quiet, never
 * ahead of the card's own first screen. Until the answer, the line shows
 * without its numbers; if the offer has ended or the answer cannot be had, it
 * goes.
 */
export default function OfferBar({
  offer,
  confirm = false,
}: {
  offer: OfferBanner;
  confirm?: boolean;
}): ReactElement | null {
  const [serverNow, setServerNow] = useState<number | null>(confirm ? null : offer.serverNow);
  const [gone, setGone] = useState(false);
  const left = useOfferCountdown(offer.endsAt, serverNow);

  useEffect(() => {
    if (!confirm) {
      return;
    }

    let stopped = false;
    let cancel = (): void => undefined;

    const ask = async (): Promise<void> => {
      try {
        const response = await fetch("/api/offer", { cache: "no-store" });
        const answer = (await response.json()) as { offer: OfferBanner | null };

        if (stopped) {
          return;
        }

        /* Over, switched off, or another offer by now: this one is not shown. */
        if (
          !response.ok ||
          answer.offer === null ||
          answer.offer.code !== offer.code ||
          answer.offer.endsAt !== offer.endsAt
        ) {
          setGone(true);
          return;
        }

        setServerNow(answer.offer.serverNow);
      } catch {
        if (!stopped) {
          setGone(true);
        }
      }
    };

    const whenQuiet = (): void => {
      if (typeof window.requestIdleCallback === "function") {
        const id = window.requestIdleCallback(() => void ask(), { timeout: 2000 });
        cancel = () => window.cancelIdleCallback(id);
      } else {
        const id = window.setTimeout(() => void ask(), 300);
        cancel = () => window.clearTimeout(id);
      }
    };

    if (document.readyState === "complete") {
      whenQuiet();
    } else {
      window.addEventListener("load", whenQuiet, { once: true });
    }

    return () => {
      stopped = true;
      window.removeEventListener("load", whenQuiet);
      cancel();
    };
  }, [confirm, offer.code, offer.endsAt]);

  if (gone || left === 0) {
    return null;
  }

  /* The code picked out where the line says it. */
  const [before, after] = offer.bar.includes(offer.code)
    ? offer.bar.split(offer.code, 2)
    : [offer.bar, null];

  return (
    <p className="overflow-hidden text-[0.75rem] leading-5 text-ellipsis whitespace-nowrap">
      {before}
      {after === null ? null : (
        <>
          <span className="font-semibold tracking-wide text-[var(--strip-highlight,var(--lifafa-marigold))]">
            {offer.code}
          </span>
          {after}
        </>
      )}
      {/* role="timer": read when asked for, never announced at every tick. */}
      <span role="timer" className="tabular-nums">
        {left === null ? "" : ` Ends in ${formatTimeLeft(left, false)}`}
      </span>
    </p>
  );
}
