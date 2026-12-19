"use client";

import { useEffect, useState, type CSSProperties, type ReactElement } from "react";
import { useCardStill } from "@/hooks/useCardStill";
import { useCoverOpen } from "@/hooks/useCoverOpen";
import { useBurstGate } from "@/hooks/useRevealGate";
import styles from "@/templates/monisha-ivory/ivory.module.css";

/*
  Fixed numbers, not random ones, so the server and the browser draw the same:
  where each falls across the screen, how long it takes, when it first starts,
  how wide it is, how far it drifts, and whether it is a crimson or a blush one.
*/
interface Petal {
  x: number;
  fall: number;
  wait: number;
  size: number;
  drift: number;
  blush: boolean;
}

/* Twenty, and sixteen under 400px (the stylesheet hides the rest). */
const FALLING: readonly Petal[] = Array.from({ length: 20 }, (_, index) => ({
  x: (index * 37 + 4) % 98,
  fall: 10 + ((index * 7) % 6),
  wait: ((index * 13) % 20) * 0.6,
  size: 11 + ((index * 5) % 8),
  drift: ((index * 29) % 60) - 30,
  blush: index % 9 === 1 || index % 9 === 3 || index % 9 === 6 || index % 9 === 8,
}));

interface BurstPetal {
  x: number;
  y: number;
  rise: number;
  drift: number;
  time: number;
  size: number;
  blush: boolean;
}

const BURST: readonly BurstPetal[] = Array.from({ length: 14 }, (_, index) => ({
  x: (index * 43 + 7) % 96,
  y: 26 + ((index * 31) % 46),
  rise: 60 + ((index * 47) % 90),
  drift: ((index * 53) % 120) - 60,
  time: 3.2 + ((index * 3) % 5) * 0.3,
  size: 11 + ((index * 5) % 8),
  blush: index % 5 === 1 || index % 5 === 3,
}));

const BURST_GONE_MS = 4800;

function shape(size: number): CSSProperties {
  return { width: `${size}px`, height: `${Math.round(size * 0.64)}px` };
}

/** Petals falling one after another from the top of whatever holds them. */
export function FallingPetals({ count = FALLING.length }: { count?: number }): ReactElement {
  return (
    <>
      {FALLING.slice(0, count).map((petal, index) => (
        <span
          key={index}
          className={styles.petalFall}
          style={
            {
              left: `${petal.x}%`,
              animationDuration: `${petal.fall}s`,
              animationDelay: `${petal.wait}s`,
              "--drift": `${petal.drift}px`,
            } as CSSProperties
          }
        >
          <span
            className={`${styles.petal} ${petal.blush ? styles.petalBlush : ""}`}
            style={{ ...shape(petal.size), animationDuration: `${3 + (index % 4) * 0.6}s` }}
          />
        </span>
      ))}
    </>
  );
}

/** A handful thrown up once, then falling out of sight as they fade. */
export function PetalBurst({ count = BURST.length }: { count?: number }): ReactElement {
  return (
    <>
      {BURST.slice(0, count).map((petal, index) => (
        <span
          key={index}
          className={styles.petalThrow}
          style={
            {
              left: `${petal.x}%`,
              top: `${petal.y}%`,
              animationDuration: `${petal.time}s`,
              "--rise": `${-petal.rise}px`,
              "--drift": `${petal.drift}px`,
            } as CSSProperties
          }
        >
          <span
            className={`${styles.petal} ${petal.blush ? styles.petalBlush : ""}`}
            style={{ ...shape(petal.size), animationDuration: `${2.4 + (index % 4) * 0.5}s` }}
          />
        </span>
      ))}
    </>
  );
}

/** True while nobody is looking at the tab, when no loop should run. */
export function useTabHidden(): boolean {
  const [hidden, setHidden] = useState<boolean>(false);

  useEffect(() => {
    const onVisibility = (): void => setHidden(document.visibilityState === "hidden");

    document.addEventListener("visibilitychange", onVisibility);

    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  return hidden;
}

/**
 * Rose petals down the whole card: a burst as the ribbon comes undone, then a
 * slow fall for as long as the card is read. The fall starts empty and fills
 * over its first seconds, so with the burst there are about twenty on screen
 * at once and never more than twenty-five.
 *
 * BEHIND EVERY WORD, OVER THE PAPER. The layer sits above the card's ground
 * and the arch's ivory and below all that is read or tapped (the z-indexes in
 * ivory.module.css), and takes no taps. Transform and opacity only, paused
 * while the tab is hidden, and nothing at all under reduced motion.
 */
export default function MonishaIvoryPetals({
  pagewide,
  band,
}: {
  pagewide: boolean;
  band: string;
}): ReactElement | null {
  const still = useCardStill();
  const open = useCoverOpen();
  const letGo = useBurstGate();
  const hidden = useTabHidden();
  const [burst, setBurst] = useState<boolean>(true);

  useEffect(() => {
    if (!letGo) {
      return;
    }

    const timer = window.setTimeout(() => setBurst(false), BURST_GONE_MS);

    return () => window.clearTimeout(timer);
  }, [letGo]);

  if (still || (!open && !letGo)) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className={`${styles.petals} ${pagewide ? styles.petalsFixed : styles.petalsPinned} ${hidden ? styles.petalsPaused : ""}`}
      style={pagewide ? undefined : ({ "--mi-band": band } as CSSProperties)}
    >
      {burst ? <PetalBurst /> : null}
      <FallingPetals />
    </div>
  );
}
