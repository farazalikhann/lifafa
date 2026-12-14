"use client";

import { useCardStill } from "@/hooks/useCardStill";
import { useRevealGate } from "@/hooks/useRevealGate";

/**
 * Whether the pictures below the card's first screen may be asked for yet.
 *
 * NOTHING UNDER THE COVER LOADS BEFORE THE COVER OPENS. While the gates are
 * closed a slow line has the cover's own pictures and then the opening film
 * to fetch; a lazy picture far down the card is still fetched early on a
 * phone (its lazy distance is thousands of pixels), and would share that
 * line. So every picture below the hero has no address until the cover has
 * let the card go (the reveal gate: the film's end, or the fallback's), and
 * is then fetched lazily, long before anyone scrolls down to it. The night
 * tile behind the sections waits the same way (`.artLater`).
 *
 * True from the start where there is no cover (the editor's preview, the
 * home page's slides).
 */
export function useLater(): boolean {
  const still = useCardStill();
  const gateOpen = useRevealGate();

  return still || gateOpen;
}
