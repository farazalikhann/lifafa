"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactElement } from "react";
import type { SceneProps } from "@/components/wish/scenes/types";
import styles from "@/components/wish/wish.module.css";

const CANDLES = [100, 125, 150, 175, 200];

/** Scene 2: a cake with five candles; tap each flame to blow it out. */
export default function CakeScene({ theme, next }: SceneProps): ReactElement {
  const [out, setOut] = useState<readonly boolean[]>(() => CANDLES.map(() => false));
  const goRef = useRef<HTMLButtonElement>(null);
  const done = out.every(Boolean);

  useEffect(() => {
    if (done) {
      goRef.current?.focus();
    }
  }, [done]);

  const blow = (index: number): void => {
    setOut((current) => current.map((isOut, at) => isOut || at === index));
  };

  const onKey = (index: number) => (event: KeyboardEvent<SVGGElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      blow(index);
    }
  };

  return (
    <div className={styles.scene}>
      <p className={styles.kick}>Pehle wish maango</p>
      <h2>Candles bujhao</h2>

      <svg className={styles.cake} viewBox="0 0 300 260" role="group" aria-label="Cake">
        <ellipse cx="150" cy="238" rx="128" ry="16" fill="#0004" />
        <ellipse cx="150" cy="230" rx="124" ry="14" fill="#fff" opacity=".9" />
        <rect x="44" y="150" width="212" height="78" rx="14" fill={theme.ps} />
        <rect x="150" y="150" width="106" height="78" rx="14" fill="#000" opacity=".06" />
        <path
          d="M44 166c0-10 6-16 16-16h180c10 0 16 6 16 16v4c-10 0-10 14-20 14s-10-12-22-12-10 16-22 16-12-14-24-14-10 12-22 12-12-16-24-16-10 14-22 14-12-12-22-12-8 10-18 10z"
          fill={theme.pa}
        />
        <rect x="74" y="98" width="152" height="56" rx="12" fill="#fff6ef" />
        <path
          d="M74 112c0-8 5-14 13-14h126c8 0 13 6 13 14v2c-8 0-8 10-16 10s-8-9-17-9-8 12-17 12-9-11-18-11-8 9-17 9-9-12-18-12-8 10-16 10-9-8-16-8z"
          fill={theme.pa}
          opacity=".85"
        />
        <g fill="#fff">
          {[70, 96, 122, 178, 204, 230].map((x, index) => (
            <circle key={x} cx={x} cy={206 - (index % 2) * 8} r="4" />
          ))}
        </g>

        {CANDLES.map((x, index) => (
          <g
            key={x}
            className={`${styles.candle} ${out[index] ? styles.out : ""}`}
            role="button"
            tabIndex={0}
            aria-label={`Candle ${index + 1}`}
            aria-pressed={out[index]}
            onClick={() => blow(index)}
            onKeyDown={onKey(index)}
          >
            {/* The whole candle and the air over it take the tap, not just the flame. */}
            <rect x={x - 14} y="20" width="28" height="80" fill="transparent" />
            <circle className={styles.ring} cx={x} cy="48" r="13" fill="none" stroke={theme.pi} strokeWidth="2" />
            <rect x={x - 4} y="60" width="8" height="38" rx="3" fill="#fff" />
            <path d={`M${x - 4} 68l8-5M${x - 4} 80l8-5M${x - 4} 92l8-5`} stroke={theme.pa} strokeWidth="2.5" />
            <path className={styles.flame} d={`M${x} 36c6 8 8 13 8 17a8 8 0 0 1-16 0c0-4 2-9 8-17z`} fill="#ffcf5c" />
            <path className={styles.flame} d={`M${x} 45c3 4 4 6 4 8a4 4 0 0 1-8 0c0-2 1-4 4-8z`} fill="#fff4d0" />
            <circle className={styles.smoke} cx={x} cy="48" r="6" fill="#fff8" />
          </g>
        ))}
      </svg>

      <p className={styles.hint} aria-live="polite">
        {done ? "Ho gaya! Ab ye wish zaroor poori hogi" : "Har flame pe tap karo"}
      </p>
      {done ? (
        <button ref={goRef} type="button" className={styles.go} onClick={next}>
          Wish poori hogi, aage chalo
        </button>
      ) : null}
    </div>
  );
}
