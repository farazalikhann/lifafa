"use client";

import { useEffect, useState, type CSSProperties, type ReactElement } from "react";
import { useCoverOpen } from "@/hooks/useCoverOpen";
import styles from "@/templates/chandni-mahal/chandni.module.css";

/*
  Ten faint gold sparkles, six under 400px (the stylesheet hides the rest).
  Fixed numbers, not random ones, so the server and the browser draw the
  same: where each rises across the screen, how long its rise takes, how far
  into it it starts, how big it is, and how fast it twinkles.
*/
const SPARKLES: readonly {
  x: number;
  rise: number;
  start: number;
  size: number;
  twinkle: number;
}[] = [
  { x: 8, rise: 34, start: 4, size: 3, twinkle: 2.8 },
  { x: 27, rise: 41, start: 19, size: 2, twinkle: 3.6 },
  { x: 46, rise: 30, start: 11, size: 3, twinkle: 2.4 },
  { x: 66, rise: 38, start: 27, size: 2, twinkle: 3.2 },
  { x: 85, rise: 33, start: 7, size: 3, twinkle: 2.9 },
  { x: 95, rise: 44, start: 22, size: 2, twinkle: 3.9 },
  { x: 17, rise: 39, start: 31, size: 2, twinkle: 3.4 },
  { x: 56, rise: 36, start: 2, size: 2, twinkle: 2.6 },
  { x: 37, rise: 45, start: 15, size: 3, twinkle: 3.7 },
  { x: 76, rise: 32, start: 24, size: 2, twinkle: 3.1 },
];

/**
 * A few faint gold sparkles drifting slowly up behind the card, ten at most.
 *
 * Behind everything that is read: the layer sits under the card's sections
 * (z-index below them) and takes no taps (pointer-events: none), so a
 * sparkle never lies over a name, a button or the form. Each is two boxes:
 * one rises (translate), one twinkles (opacity). Compositor animations only,
 * paused while the tab is hidden, never started until the cover has gone,
 * and none at all under reduced motion.
 */
export default function ChandniMahalSparkles({
  pagewide,
  band,
}: {
  pagewide: boolean;
  band: string;
}): ReactElement | null {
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
      className={`${styles.sparkles} ${pagewide ? styles.sparklesFixed : styles.sparklesPinned} ${hidden ? styles.sparklesPaused : ""}`}
      style={pagewide ? undefined : ({ "--cm-band": band } as CSSProperties)}
    >
      {SPARKLES.map((sparkle, index) => (
        <span
          key={index}
          className={styles.sparkleRise}
          style={{
            left: `${sparkle.x}%`,
            animationDuration: `${sparkle.rise}s`,
            animationDelay: `-${sparkle.start}s`,
          }}
        >
          <span
            className={styles.sparkle}
            style={{
              width: `${sparkle.size}px`,
              height: `${sparkle.size}px`,
              animationDuration: `${sparkle.twinkle}s`,
            }}
          />
        </span>
      ))}
    </div>
  );
}
