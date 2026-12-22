"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** later(fn, ms): a timeout that is cleared when the scene goes, so nothing fires into a scene no longer there. */
export function useLater(): (callback: () => void, ms: number) => void {
  const timers = useRef<number[]>([]);
  /* Asked for after the scene has gone (an animation that finished late): never set. */
  const alive = useRef(false);

  useEffect(() => {
    const list = timers.current;

    alive.current = true;

    return () => {
      alive.current = false;
      for (const id of list) {
        window.clearTimeout(id);
      }
      list.length = 0;
    };
  }, []);

  return useCallback((callback: () => void, ms: number) => {
    if (alive.current) {
      timers.current.push(window.setTimeout(callback, ms));
    }
  }, []);
}

/** Whether the tab is hidden: false on the server and until the page has run. */
export function usePageHidden(): boolean {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const update = (): void => setHidden(document.visibilityState === "hidden");

    update();
    document.addEventListener("visibilitychange", update);

    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  return hidden;
}

/** Whether the person asked their device for less motion: false on the server and until the page has run. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = (): void => setReduced(query.matches);

    update();
    query.addEventListener("change", update);

    return () => query.removeEventListener("change", update);
  }, []);

  return reduced;
}
