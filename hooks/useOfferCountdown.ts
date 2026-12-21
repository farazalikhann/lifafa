"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

/**
 * The offer's countdown: the time left until its end, on the SERVER'S clock.
 *
 * A phone's own clock can be minutes or days wrong, so the time is never read
 * from it alone. Each page is handed the server's time with the offer
 * (lib/offers.ts, OfferBanner.serverNow); the difference from the phone's
 * clock is kept here, and every tick reads the phone's clock plus that
 * difference. The difference is taken when the page has the server's answer,
 * so it is out by the time that answer took to arrive: under a second or two,
 * and always towards more time left, never towards an early end.
 *
 * ONE CLOCK FOR THE PAGE. Every countdown on it reads the same store, which
 * ticks at each whole second of the server's time while anything is
 * listening, and not at all while the tab is hidden: it starts again from the
 * true time when the tab comes back, so nothing is counted in the dark.
 *
 * NOTHING IN THE SERVER'S HTML. Until the page has run, the time is unknown
 * (null) on the server and in the first render alike, so the page's HTML has
 * no numbers in it and hydration matches; they appear once it has run.
 */

/** The server's clock less the phone's, in ms; null until a server has told this page its time. */
let skew: number | null = null;
/** The server's time now, to the whole second; what the countdowns render from. */
let second: number | null = null;
const listeners = new Set<() => void>();
let timer: number | undefined;

function serverTime(): number | null {
  return skew === null ? null : Date.now() + skew;
}

function update(): void {
  const now = serverTime();
  const next = now === null ? null : Math.floor(now / 1000) * 1000;

  if (next !== second) {
    second = next;
    for (const listener of listeners) {
      listener();
    }
  }
}

function schedule(): void {
  window.clearTimeout(timer);
  timer = undefined;
  const now = serverTime();

  if (now === null || listeners.size === 0 || document.visibilityState === "hidden") {
    return;
  }

  /* Just past the next whole second, so the seconds turn over when they should. */
  timer = window.setTimeout(
    () => {
      update();
      schedule();
    },
    1000 - (now % 1000) + 20,
  );
}

function handleVisibility(): void {
  if (document.visibilityState === "visible") {
    update();
  }

  schedule();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  if (listeners.size === 1) {
    document.addEventListener("visibilitychange", handleVisibility);
  }

  update();
  schedule();

  return () => {
    listeners.delete(listener);

    if (listeners.size === 0) {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.clearTimeout(timer);
      timer = undefined;
    }
  };
}

/** What the server said its time was, just now. The latest answer wins. */
export function syncServerClock(serverNow: number): void {
  skew = serverNow - Date.now();
  update();
  schedule();
}

/**
 * Milliseconds left until `endsAt` on the server's clock (a whole number of
 * seconds), or null while the page does not know the server's time yet: in
 * the server's HTML, and until `serverNow` is given. Once it reaches 0 it
 * stays 0: the offer is over and nothing starts it again.
 */
export function useOfferCountdown(endsAt: string, serverNow: number | null): number | null {
  useEffect(() => {
    if (serverNow !== null) {
      syncServerClock(serverNow);
    }
  }, [serverNow]);

  const now = useSyncExternalStore(
    subscribe,
    () => second,
    () => null,
  );
  const ended = useRef(false);

  if (ended.current) {
    return 0;
  }

  if (now === null) {
    return null;
  }

  const left = Math.max(0, Date.parse(endsAt) - now);

  if (left === 0) {
    ended.current = true;
  }

  return left;
}
