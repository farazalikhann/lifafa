"use client";

import { useSyncExternalStore } from "react";

/**
 * The page's side of the cover's hold (hooks/useCoverOpen.ts's
 * CoverHoldContext), for what is not inside the card: the demo's links to
 * /create, which Next prefetches as soon as they are on the page, and which
 * sit outside the shell's providers.
 *
 * ONCE A PAGE. The hold is let go once, by the first cover that lets it go,
 * and never taken again: a cover mounted later (a Replay) finds the card's
 * pictures already in, and holding them again would only take them away.
 *
 * THE SERVER'S HTML IS HELD. The cover's layer carries `data-cover-hold` while
 * it holds, so the first read in the browser agrees with what the server drew,
 * whatever order the page's parts wake in.
 */

/** On the cover's layer while its hold is on, in the server's HTML too. */
export const COVER_HOLD_ATTRIBUTE = "data-cover-hold";

let released = false;
let held: boolean | null = null;
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function snapshot(): boolean {
  if (held === null) {
    held = !released && document.querySelector(`[${COVER_HOLD_ATTRIBUTE}]`) !== null;
  }

  return held;
}

function serverSnapshot(): boolean {
  return true;
}

/** Whether this page has already let its hold go. Always false on the server. */
export function coverHoldReleased(): boolean {
  return released;
}

/** Called by a cover that holds, as it mounts. */
export function takeCoverHold(): void {
  if (released || held === true) {
    return;
  }

  held = true;
  notify();
}

/** Lets the hold go, for good. Safe to call more than once. */
export function releaseCoverHold(): void {
  if (released) {
    return;
  }

  released = true;

  if (held !== false) {
    held = false;
    notify();
  }
}

/**
 * Whether the page's hold is still on. True in the server's HTML and the
 * hydration that matches it; false on a page with no cover that holds.
 */
export function usePageHeld(): boolean {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}
