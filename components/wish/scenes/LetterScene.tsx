"use client";

import { useEffect, useRef, useState, type ReactElement } from "react";
import { wishLetter } from "@/lib/wish/wish";
import { useLater } from "@/components/wish/hooks";
import type { SceneProps } from "@/components/wish/scenes/types";
import styles from "@/components/wish/wish.module.css";

/** Two letters every 28 ms: a letter of 400 characters types in under six seconds. */
const STEP_CHARS = 2;
const STEP_MS = 28;

/** The wax seal on the envelope, in the theme's soft accent. */
function Seal({ colour }: { colour: string }): ReactElement {
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true">
      <path
        d="M100 8c14 0 18 10 30 13s24-4 32 6 2 22 8 33 18 16 16 30-15 16-18 28 6 24-4 33-22 3-33 9-16 18-31 18-18-13-30-17-25 4-33-6-2-22-8-33-17-16-15-30 15-17 18-29-5-23 5-32 22-2 33-8S86 8 100 8z"
        fill={colour}
      />
      <circle cx="100" cy="100" r="62" fill="none" stroke="#0003" strokeWidth="5" />
      <path d="M100 140c-30-19-48-35-48-54 0-13 10-22 22-22 11 0 20 7 26 16 6-9 15-16 26-16 12 0 22 9 22 22 0 19-18 35-48 54z" fill="#0002" />
      <path d="M100 136c-28-18-44-33-44-50 0-12 9-20 20-20 10 0 18 7 24 15 6-8 14-15 24-15 11 0 20 8 20 20 0 17-16 32-44 50z" fill="#fff6" />
      <path d="M64 60a52 52 0 0 1 40-18" stroke="#fff7" strokeWidth="6" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Scene 5: an envelope sealed with wax; tapped, it opens and the letter comes
 * out and types itself. A tap on the letter shows it all at once.
 */
export default function LetterScene({ wish, theme, reduced, hidden, next }: SceneProps): ReactElement {
  const later = useLater();
  const text = wishLetter(wish);
  const [stage, setStage] = useState<"sealed" | "opening" | "letter">("sealed");
  const [typed, setTyped] = useState(0);
  const goRef = useRef<HTMLButtonElement>(null);
  const done = typed >= text.length;

  const open = (): void => {
    if (stage !== "sealed") {
      return;
    }

    setStage("opening");
    /* Under reduced motion the envelope does not move: the letter fades in at once, written out. */
    if (reduced) {
      setTyped(text.length);
    }
    later(() => setStage("letter"), reduced ? 300 : 1500);
  };

  /* Typing, two letters at a time; it waits while the tab is hidden. */
  useEffect(() => {
    if (stage !== "letter" || done || hidden) {
      return;
    }

    const id = window.setTimeout(() => setTyped((count) => Math.min(text.length, count + STEP_CHARS)), STEP_MS);

    return () => window.clearTimeout(id);
  }, [stage, typed, done, hidden, text.length]);

  useEffect(() => {
    if (stage === "letter" && done) {
      goRef.current?.focus({ preventScroll: true });
    }
  }, [stage, done]);

  if (stage === "letter") {
    return (
      <div className={styles.scene}>
        <div className={styles.paper} onClick={() => setTyped(text.length)}>
          <p>
            {text.slice(0, typed)}
            <span className={styles.untyped} aria-hidden="true">
              {text.slice(typed)}
            </span>
          </p>
          <p className={`${styles.signature} ${done ? "" : styles.signatureWaiting}`}>From the heart, {wish.from.trim() || "someone special"}</p>
        </div>
        {done ? (
          <button ref={goRef} type="button" className={styles.go} onClick={next}>
            One last surprise
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div className={styles.scene}>
      <p className={styles.kick}>And something more</p>
      <h2>A letter for you</h2>
      <button type="button" className={`${styles.envelope} ${stage === "opening" ? styles.envOpen : ""}`} aria-label="Open the envelope" onClick={open}>
        <span className={styles.envBack} />
        <span className={styles.envPaper} />
        <span className={styles.envFront} />
        <span className={styles.envFlap} />
        <span className={styles.envSeal}>
          <Seal colour={theme.ps} />
        </span>
      </button>
      <p className={styles.hint}>Tap the envelope</p>
    </div>
  );
}
