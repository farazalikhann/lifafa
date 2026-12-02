"use client";

import { useEffect, useState, type CSSProperties, type ReactElement } from "react";
import { useCoverOpen } from "@/hooks/useCoverOpen";
import { ART } from "@/templates/mulmul/art";
import styles from "@/templates/mulmul/mulmul.module.css";

/*
  Ten embroidered petals, six under 400px (the stylesheet hides the rest).
  Fixed numbers, not random ones, so the server and the browser draw the
  same: where each falls across the screen, how long it takes, how far into
  its fall it starts, how big it is, and how fast it sways.
*/
const PETALS: readonly {
  x: number;
  fall: number;
  start: number;
  size: number;
  sway: number;
}[] = [
  { x: 7, fall: 21, start: 3, size: 18, sway: 3.8 },
  { x: 26, fall: 25, start: 12, size: 14, sway: 4.6 },
  { x: 44, fall: 19, start: 7, size: 20, sway: 3.4 },
  { x: 63, fall: 23, start: 16, size: 15, sway: 4.9 },
  { x: 82, fall: 20, start: 2, size: 17, sway: 4.1 },
  { x: 94, fall: 26, start: 10, size: 13, sway: 4.4 },
  { x: 16, fall: 24, start: 19, size: 15, sway: 3.6 },
  { x: 53, fall: 22, start: 5, size: 13, sway: 4.7 },
  { x: 36, fall: 27, start: 21, size: 16, sway: 4 },
  { x: 72, fall: 21, start: 14, size: 14, sway: 3.9 },
];

/**
 * Embroidered peach flowers drifting down behind the card, ten at most.
 *
 * Behind everything that is read: the layer sits under the card's sections
 * (z-index below them) and takes no taps (pointer-events: none), so a petal
 * never lies over a name, a button or the form. Each petal is three boxes:
 * one falls (translate), one sways and turns (translate and rotate), one is
 * the petal. Compositor animations only, paused while the tab is hidden,
 * never started until the cover has gone, and none at all under reduced
 * motion.
 */
export default function MulmulPetals({ pagewide, band }: { pagewide: boolean; band: string }): ReactElement | null {
  const open = useCoverOpen();
  const [hidden, setHidden] = useState<boolean>(false);

  useEffect(() => {
    const onVisibility = (): void => setHidden(document.visibilityState === "hidden");

    document.addEventListener("visibilitychange", onVisibility);

    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  if (!open) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className={`${styles.petals} ${pagewide ? styles.petalsFixed : styles.petalsPinned} ${hidden ? styles.petalsPaused : ""}`}
      style={pagewide ? undefined : ({ "--mm-band": band } as CSSProperties)}
    >
      {PETALS.map((petal, index) => (
        <span
          key={index}
          className={styles.petalFall}
          style={{
            left: `${petal.x}%`,
            animationDuration: `${petal.fall}s`,
            animationDelay: `-${petal.start}s`,
          }}
        >
          <span className={styles.petalSway} style={{ animationDuration: `${petal.sway}s` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ART.petal}
              alt=""
              decoding="async"
              draggable={false}
              className={styles.petal}
              style={{ width: `${petal.size}px`, height: `${petal.size}px` }}
            />
          </span>
        </span>
      ))}
    </div>
  );
}
