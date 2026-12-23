"use client";

import { useContext, useEffect, useRef, useState, type ReactElement } from "react";
import { createPortal } from "react-dom";
import { WishLayerContext } from "@/components/wish/layer";
import type { SceneProps } from "@/components/wish/scenes/types";
import styles from "@/components/wish/wish.module.css";

/** Where each of up to six stars sits in the sky, in percent across and down. */
const PLACES: readonly (readonly [number, number])[] = [
  [20, 24],
  [74, 16],
  [48, 42],
  [16, 70],
  [80, 62],
  [52, 82],
];

/** Scene 3: a star for each photo; tapping one opens it as a polaroid. Left out when there are no photos. */
export default function MemoriesScene({ wish, theme, next }: SceneProps): ReactElement {
  const photos = wish.photos.slice(0, PLACES.length);
  const [seen, setSeen] = useState<ReadonlySet<number>>(() => new Set());
  const [open, setOpen] = useState<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const starRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const lastOpened = useRef<number | null>(null);
  const goRef = useRef<HTMLButtonElement>(null);
  /* The polaroid is drawn over the whole player, not inside the scene (whose entrance moves it). */
  const layer = useContext(WishLayerContext);
  const allSeen = seen.size >= photos.length;

  const show = (index: number): void => {
    lastOpened.current = index;
    setSeen((current) => new Set(current).add(index));
    setOpen(index);
  };

  const close = (): void => setOpen(null);

  /* The polaroid's button has the focus while it is open, and the star gets it back after; Escape closes it. */
  useEffect(() => {
    if (open === null) {
      const back = lastOpened.current;

      if (back !== null) {
        (allSeen ? goRef.current : starRefs.current[back])?.focus();
      }
      return;
    }

    closeRef.current?.focus();

    const onKey = (event: globalThis.KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(null);
      }
    };

    window.addEventListener("keydown", onKey, true);

    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, allSeen]);

  const star = (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M32 4c3 16 12 25 28 28-16 3-25 12-28 28-3-16-12-25-28-28C20 29 29 20 32 4z" fill={theme.ps} />
      <circle cx="32" cy="32" r="6" fill="#fff" />
    </svg>
  );

  const left = photos.length - seen.size;
  const hint =
    seen.size === 0
      ? photos.length === 1
        ? "A memory is hidden here. Tap the star"
        : `${photos.length} memories are hidden here. Tap the stars`
      : allSeen
        ? "You found every memory"
        : `${left} more to find`;
  const shown = open === null ? null : photos[open];

  return (
    <div className={styles.scene}>
      <p className={styles.kick}>A sky full of memories</p>
      <h2>Every star, a memory</h2>

      <div className={styles.sky}>
        {photos.map((_, index) => (
          <button
            key={index}
            ref={(element) => {
              starRefs.current[index] = element;
            }}
            type="button"
            className={`${styles.memoryStar} ${seen.has(index) ? styles.seen : ""}`}
            style={{ left: `${PLACES[index][0]}%`, top: `${PLACES[index][1]}%` }}
            aria-label={`Memory ${index + 1}`}
            onClick={() => show(index)}
          >
            {star}
          </button>
        ))}
      </div>

      <p className={styles.hint} aria-live="polite">
        {open === null ? hint : ""}
      </p>
      {allSeen && open === null ? (
        <button ref={goRef} type="button" className={styles.go} onClick={next}>
          Continue
        </button>
      ) : null}

      {shown != null && layer !== null
        ? createPortal(
        <div
          className={styles.polaroidBack}
          role="dialog"
          aria-modal="true"
          aria-label={shown.caption.trim() || "Memory"}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              close();
            }
          }}
        >
          <div className={styles.polaroid}>
            {/* eslint-disable-next-line @next/next/no-img-element -- the maker's own photo, at its own size */}
            <img src={shown.src} alt="Memory" />
            <p>{shown.caption.trim() || "\u00a0"}</p>
            <button ref={closeRef} type="button" onClick={close}>
              Close
            </button>
          </div>
        </div>,
            layer,
          )
        : null}
    </div>
  );
}
