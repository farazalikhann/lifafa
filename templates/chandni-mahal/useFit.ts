"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";

/** The smallest the words in a fixed box are set, as a share of their size. */
const MIN_FIT = 0.6;
const STEP = 0.04;

/**
 * Keeps the words in a box of fixed size (the doorway, the jharokha's panel,
 * an arch's dark middle) inside it, whatever the host wrote: the box's
 * `--cm-fit` (1 to start) is stepped down until nothing spills past its foot
 * or its sides, never below MIN_FIT. The words' sizes are written as their
 * box's width times `--cm-fit`, so a longer note is set smaller and a short
 * one keeps its size.
 *
 * Measured when the box is drawn, again once the card's fonts are in (a face
 * that arrives late is wider or narrower than its fallback), and when the
 * box changes size: never while anything moves. The value is written
 * straight onto the box, so measuring draws nothing again.
 *
 * `key` is what the words are: a change of it measures again. `min` sets
 * the smallest share for this box instead of MIN_FIT; `onSpill` is told when
 * the words still spill at it, so the caller can move some of them out.
 */
export function useFit<T extends HTMLElement>(
  key: string,
  options: { min?: number; onSpill?: () => void } = {},
): RefObject<T | null> {
  const ref = useRef<T | null>(null);
  /* The latest, read when measuring (kept before it, below): a new callback each draw measures nothing again. */
  const latest = useRef(options);

  useLayoutEffect(() => {
    latest.current = options;
  });

  useLayoutEffect(() => {
    const box = ref.current;

    if (box === null) {
      return;
    }

    let width = -1;
    let height = -1;

    const fit = (): void => {
      const min = latest.current.min ?? MIN_FIT;
      const spills = (): boolean => box.scrollHeight > box.clientHeight + 1 || box.scrollWidth > box.clientWidth + 1;
      let scale = 1;
      box.style.setProperty("--cm-fit", "1");

      while (scale > min && spills()) {
        scale = Math.max(min, Math.round((scale - STEP) * 100) / 100);
        box.style.setProperty("--cm-fit", String(scale));
      }

      width = box.clientWidth;
      height = box.clientHeight;

      if (latest.current.onSpill !== undefined && spills()) {
        latest.current.onSpill();
      }
    };

    fit();

    let cancelled = false;
    void document.fonts?.ready.then(() => {
      if (!cancelled) {
        fit();
      }
    });

    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            /* Only a real change of size: the words' own changes do not move the box. */
            if (box.clientWidth !== width || box.clientHeight !== height) {
              fit();
            }
          });
    observer?.observe(box);

    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, [key]);

  return ref;
}
