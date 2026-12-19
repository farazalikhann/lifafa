"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

/**
 * A row of cards the guest swipes, snapped by the browser: which card is at
 * the middle, and a way to go to one. Read once a frame at most while the row
 * is scrolled, and never otherwise.
 */
export function useCarousel(count: number): {
  ref: RefObject<HTMLDivElement | null>;
  active: number;
  goTo: (index: number) => void;
} {
  const ref = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState<number>(0);

  useEffect(() => {
    const row = ref.current;

    if (row === null || count < 2) {
      return;
    }

    let frame: number | null = null;
    const read = (): void => {
      frame = null;
      const middle = row.scrollLeft + row.clientWidth / 2;
      let nearest = 0;
      let best = Infinity;

      Array.from(row.children).forEach((card, index) => {
        const element = card as HTMLElement;
        const away = Math.abs(element.offsetLeft + element.offsetWidth / 2 - middle);

        if (away < best) {
          best = away;
          nearest = index;
        }
      });

      setActive(nearest);
    };
    const onScroll = (): void => {
      frame ??= window.requestAnimationFrame(read);
    };

    row.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      row.removeEventListener("scroll", onScroll);

      if (frame !== null) {
        window.cancelAnimationFrame(frame);
      }
    };
  }, [count]);

  const goTo = useCallback((index: number): void => {
    const row = ref.current;
    const card = row?.children[index] as HTMLElement | undefined;

    if (row === null || card === undefined) {
      return;
    }

    /* The row alone: scrollIntoView would move the page as well. */
    row.scrollTo({
      left: card.offsetLeft + card.offsetWidth / 2 - row.clientWidth / 2,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }, []);

  return { ref, active, goTo };
}
