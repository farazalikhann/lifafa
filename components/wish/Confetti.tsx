"use client";

import { useEffect, useMemo, useState, type CSSProperties, type ReactElement } from "react";
import styles from "@/components/wish/wish.module.css";

/** Pieces on a phone of 400 px or wider; under that, the first SMALL_COUNT. */
const COUNT = 30;
const SMALL_COUNT = 22;
/** Long enough for the slowest piece to land. */
const LIFETIME_MS = 7500;

/** A small fixed sequence of numbers between 0 and 1, the same every time. */
function sequence(seed: number): () => number {
  let state = seed;

  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

/**
 * Confetti for the finale: a few dozen paper pieces falling, each on its own
 * CSS animation of transform alone, then gone. Not drawn under reduced motion.
 */
export default function Confetti({ colours }: { colours: readonly string[] }): ReactElement | null {
  const [falling, setFalling] = useState(true);
  const pieces = useMemo(() => {
    const random = sequence(20261222);

    return Array.from({ length: COUNT }, (_, index) => {
      const size = 4 + random() * 5;

      return {
        index,
        style: {
          left: `${random() * 100}%`,
          width: `${size.toFixed(1)}px`,
          height: `${(size / 2).toFixed(1)}px`,
          background: colours[Math.floor(random() * colours.length)],
          "--dx": `${((random() - 0.5) * 160).toFixed(0)}px`,
          "--rot": `${((random() - 0.5) * 1440).toFixed(0)}deg`,
          "--dur": `${(3.4 + random() * 2.2).toFixed(2)}s`,
          "--delay": `${(random() * 1.4).toFixed(2)}s`,
        } as CSSProperties,
      };
    });
  }, [colours]);

  useEffect(() => {
    const id = window.setTimeout(() => setFalling(false), LIFETIME_MS);

    return () => window.clearTimeout(id);
  }, []);

  if (!falling) {
    return null;
  }

  return (
    <div className={styles.confetti} aria-hidden="true">
      {pieces.map((piece) => (
        <span key={piece.index} className={`${styles.piece} ${piece.index >= SMALL_COUNT ? styles.extra : ""}`} style={piece.style} />
      ))}
    </div>
  );
}
