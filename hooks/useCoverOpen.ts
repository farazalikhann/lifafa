"use client";

import { createContext, useContext } from "react";

/**
 * Whether the cover over the card has finished opening and gone.
 *
 * Not the reveal gate. That one opens part way through the cover's animation,
 * so the card can be arriving underneath as the cover leaves (see
 * hooks/useRevealGate.ts). This answers the later question, "is the guest now
 * looking at the card itself?", which is what something that must wait for the
 * whole envelope or curtain to clear needs to know.
 *
 * `true` by default, so a page with no cover counts as open from the start.
 * Only CoverShell narrows it.
 */
export const CoverOpenContext = createContext<boolean>(true);

export function useCoverOpen(): boolean {
  return useContext(CoverOpenContext);
}

/**
 * Whether the cover has finished its wait and is drawn (its loader gone), or
 * there is no cover. Earlier than CoverOpenContext: the guest is looking at
 * the envelope, not yet at the card.
 *
 * For a card's pictures the cover hides: those far below its first screen,
 * and a ground the cover shows its envelope without. Asked for while the
 * cover is still waiting, they share a phone's slow line with the cover's own
 * pictures, and the cover (the page's largest paint) is held until those are
 * in. Asked for here instead, they load while the guest reads the envelope
 * and taps it, and are in long before the guest scrolls down to them.
 *
 * `true` by default, like CoverOpenContext. Only CoverShell narrows it.
 */
export const CoverReadyContext = createContext<boolean>(true);

export function useCoverReady(): boolean {
  return useContext(CoverReadyContext);
}

/**
 * Whether the card's pictures below its first screen are still held back:
 * `true` from the server's HTML until the cover is tapped or skipped, or the
 * page has gone idle after the cover is drawn, whichever comes first.
 *
 * THE COVER FIRST. While the guest waits on the loader, a slow line has one
 * job: the cover's pictures, its fonts and the card's first screen, the very
 * things the loader is waiting for. A lazy picture far down the card is still
 * fetched in that wait (a phone's lazy distance is thousands of pixels on a
 * slow line), and so is a sound only the reply plays. Held here, they come
 * after the cover, while the guest reads it, and long before anyone scrolls
 * down to them.
 *
 * Held in the server's HTML, not only after hydration: a lazy picture in that
 * HTML starts loading at the page's first layout, before any script has run.
 *
 * `false` by default: a page with no cover, and the editor's preview, hold
 * nothing. Only CoverShell narrows it, and only on a guest's page
 * (`holdBelow`). A part of the card asks through useHeldBelow, which is only
 * ever true inside BelowFirstScreen.
 */
export const CoverHoldContext = createContext<boolean>(false);

/**
 * Marks part of a card as below its first screen: what is inside it may be
 * held back while the cover waits (see CoverHoldContext). Never wrap anything
 * the first screen shows, nor anything the cover's wait reads.
 */
export const BelowFirstScreenContext = createContext<boolean>(false);

/** Whether a picture, sound or link below the card's first screen should wait. */
export function useHeldBelow(): boolean {
  const held = useContext(CoverHoldContext);
  const below = useContext(BelowFirstScreenContext);
  return held && below;
}

/** The hold itself, for a part that is below the first screen whatever it is wrapped in. */
export function useCoverHold(): boolean {
  return useContext(CoverHoldContext);
}
