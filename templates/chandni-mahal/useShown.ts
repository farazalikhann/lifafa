"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { useCardStill } from "@/hooks/useCardStill";
import { useRevealGate } from "@/hooks/useRevealGate";

/**
 * Whether a block is on screen right now, in a tab that is being looked at:
 * what keeps a loop (the hero's lanterns swaying, the arches' fairy lights)
 * running only while it can be seen. One IntersectionObserver per block and
 * one visibilitychange listener, both answered only when the answer changes;
 * nothing is read or written while the guest scrolls.
 *
 * False until the cover has let the card go: nothing under a closed cover
 * moves. A card drawn as a still never moves.
 */
export function useShown<T extends HTMLElement>(): {
  ref: RefObject<T | null>;
  shown: boolean;
} {
  const ref = useRef<T | null>(null);
  const still = useCardStill();
  const gateOpen = useRevealGate();
  const [onScreen, setOnScreen] = useState<boolean>(false);
  const [visible, setVisible] = useState<boolean>(true);

  useEffect(() => {
    const element = ref.current;

    if (still || !gateOpen || element === null || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      const last = entries[entries.length - 1];
      setOnScreen(last.isIntersecting);
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, [gateOpen, still]);

  useEffect(() => {
    const onVisibility = (): void => setVisible(document.visibilityState !== "hidden");

    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);

    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  return { ref, shown: !still && gateOpen && onScreen && visible };
}
