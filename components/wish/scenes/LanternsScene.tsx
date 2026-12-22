"use client";

import { useEffect, useRef, useState, type ReactElement } from "react";
import { wishReasons } from "@/lib/wish/wish";
import { useLater } from "@/components/wish/hooks";
import type { SceneProps } from "@/components/wish/scenes/types";
import styles from "@/components/wish/wish.module.css";

/** Scene 4: a lantern for each reason; let one go and its reason appears. Left out when there are none. */
export default function LanternsScene({ wish, theme, next }: SceneProps): ReactElement {
  const later = useLater();
  const reasons = wishReasons(wish);
  const [flown, setFlown] = useState<readonly number[]>([]);
  const [ready, setReady] = useState(false);
  const goRef = useRef<HTMLButtonElement>(null);
  const lanternRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const shown = flown.length > 0 ? flown[flown.length - 1] : null;

  useEffect(() => {
    if (ready) {
      goRef.current?.focus();
    }
  }, [ready]);

  const release = (index: number): void => {
    if (flown.includes(index)) {
      return;
    }

    const all = [...flown, index];

    setFlown(all);
    /* The next lantern still waiting has the focus, for a keyboard going down the row. */
    lanternRefs.current.find((element, at) => element !== null && !all.includes(at))?.focus();

    if (all.length >= reasons.length) {
      later(() => setReady(true), 700);
    }
  };

  const lantern = (
    <svg viewBox="0 0 56 84" aria-hidden="true">
      <path d="M20 6h16" stroke={theme.ps} strokeWidth="3" strokeLinecap="round" />
      <path d="M14 12h28c4 14 6 26 6 38 0 12-8 22-20 22S8 62 8 50c0-12 2-24 6-38z" fill={theme.pa} />
      <path d="M22 14c-3 12-4 24-4 36s4 20 10 22" stroke="#fff5" strokeWidth="3" fill="none" />
      <ellipse cx="28" cy="52" rx="10" ry="14" fill="#fff3" />
      <rect x="20" y="72" width="16" height="6" rx="2" fill={theme.ps} />
      <circle cx="28" cy="80" r="2.5" fill="#ffcf5c" />
    </svg>
  );

  return (
    <div className={styles.scene}>
      <p className={styles.kick}>{wish.from.trim() || "Koi apna"} ki taraf se</p>
      <h2>Tum khaas kyun ho</h2>

      <div className={styles.reason} aria-live="polite">
        {/* A new span for each reason, so each one rises in. */}
        <span key={shown ?? "start"}>{shown === null ? "Ek lantern chhodo" : reasons[shown]}</span>
      </div>

      <div className={styles.lanterns}>
        {reasons.map((_, index) => (
          <button
            key={index}
            ref={(element) => {
              lanternRefs.current[index] = element;
            }}
            type="button"
            className={`${styles.lantern} ${flown.includes(index) ? styles.fly : ""}`}
            aria-label={`Lantern ${index + 1}`}
            aria-disabled={flown.includes(index)}
            onClick={() => release(index)}
          >
            {lantern}
          </button>
        ))}
      </div>

      {ready ? (
        <button ref={goRef} type="button" className={styles.go} onClick={next}>
          Aage chalo
        </button>
      ) : null}
    </div>
  );
}
