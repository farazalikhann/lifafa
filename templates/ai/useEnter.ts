"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { useCardStill } from "@/hooks/useCardStill";
import { useRevealGate } from "@/hooks/useRevealGate";

/**
 * Whether a section has come on screen, once and for good: it fades up into
 * place the first time any of it is, and never again. One
 * IntersectionObserver a section, disconnected the moment it fires, so nothing
 * here runs while the guest scrolls afterwards.
 *
 * Monisha Ivory's, copied so neither template reaches into the other's
 * folder. Held until the cover lets the card go (useRevealGate). A card drawn
 * as a still (the printed copy) has everything arrived already.
 */
export function useEnter<T extends HTMLElement>(): {
  ref: RefObject<T | null>;
  entered: boolean;
} {
  const ref = useRef<T | null>(null);
  const still = useCardStill();
  const gateOpen = useRevealGate();
  const [entered, setEntered] = useState<boolean>(still);

  useEffect(() => {
    if (entered) {
      return;
    }

    const element = ref.current;

    if (
      still ||
      element === null ||
      typeof IntersectionObserver === "undefined"
    ) {
      setEntered(true);
      return;
    }

    if (!gateOpen) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setEntered(true);
          observer.disconnect();
        }
      },
      /* A little way in from the foot of the screen, so the arrival is seen and not just its end. */
      { threshold: 0, rootMargin: "0px 0px -12% 0px" },
    );

    observer.observe(element);

    return () => observer.disconnect();
  }, [entered, gateOpen, still]);

  return { ref, entered };
}
