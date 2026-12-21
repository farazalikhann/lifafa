"use client";

import { createContext, useContext, type ReactElement, type ReactNode } from "react";
import OfferBar from "@/components/offers/OfferBar";
import type { OfferBanner } from "@/lib/offers";

/**
 * The offer over /create's gallery: a slim line above the steps, scrolling
 * away with the page while the steps stay pinned.
 *
 * Decided by the server for this request (lib/coupons/offer.ts, read by
 * app/create/page.tsx and its loading.tsx) and drawn the same way twice: by
 * the gallery the server draws first (GalleryFirstScreen), and by the
 * wizard's own gallery when it takes over (Wizard), which reads it from here.
 * The same markup in the same place, so nothing moves at the handover.
 */

const GalleryOfferContext = createContext<OfferBanner | null>(null);

export function GalleryOfferProvider({
  value,
  children,
}: {
  value: OfferBanner | null;
  children: ReactNode;
}): ReactElement {
  return <GalleryOfferContext.Provider value={value}>{children}</GalleryOfferContext.Provider>;
}

export function useGalleryOffer(): OfferBanner | null {
  return useContext(GalleryOfferContext);
}

export default function GalleryOfferBar({ offer }: { offer: OfferBanner }): ReactElement {
  return (
    /* Gone with its line: at the offer's end the line takes itself away, and the row with it. */
    <div className="hidden border-b border-[var(--lifafa-marigold)]/30 bg-[var(--lifafa-ink-raised)] has-[p]:block">
      <div className="mx-auto max-w-6xl px-4 py-1.5 text-[var(--lifafa-cream)] sm:px-12 lg:px-[5.5rem] xl:px-8">
        <OfferBar offer={offer} />
      </div>
    </div>
  );
}
