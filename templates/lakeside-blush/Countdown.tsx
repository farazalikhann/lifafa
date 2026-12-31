"use client";

import { useEffect, useRef, useState, type ReactElement } from "react";
import { measure, type Countdown } from "@/components/card/sections/CountdownSection";
import { eventInstant } from "@/lib/cardFormat";
import { cardCopy } from "@/lib/cardLanguage";
import styles from "@/templates/lakeside-blush/blush.module.css";
import { blushCopy, type BlushFonts } from "@/templates/lakeside-blush/shared";
import { useEnter } from "@/templates/lakeside-blush/useEnter";
import type { CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";

/**
 * The countdown, each figure inside a thin gold ring.
 *
 * Counted by the card's own `measure`, once a second, and only while it is on
 * screen and the tab is in front. Before the first count, which is only ever
 * in the browser, every figure is a dash, so the server's page and the first
 * paint agree.
 */
export default function LakesideBlushCountdown({
  draft,
  language,
  fonts,
}: {
  draft: EventDraft;
  language: CardLanguage;
  fonts: BlushFonts;
}): ReactElement | null {
  const { ref, entered } = useEnter<HTMLElement>();
  const [now, setNow] = useState<Countdown | null>(null);
  const visible = useRef<boolean>(false);
  const targetMs = eventInstant(draft.eventDate, draft.eventTime)?.getTime() ?? null;

  useEffect(() => {
    const element = ref.current;

    if (targetMs === null || element === null) {
      return;
    }

    let timer: number | null = null;
    const tick = (): void => setNow(measure(new Date(targetMs), new Date()));
    const stop = (): void => {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    };
    const run = (): void => {
      stop();

      if (visible.current && document.visibilityState === "visible") {
        tick();
        timer = window.setInterval(tick, 1000);
      }
    };

    const observer =
      typeof IntersectionObserver === "function"
        ? new IntersectionObserver((entries) => {
            visible.current = entries[entries.length - 1]?.isIntersecting ?? false;
            run();
          })
        : null;

    if (observer === null) {
      visible.current = true;
      run();
    } else {
      observer.observe(element);
    }

    document.addEventListener("visibilitychange", run);

    return () => {
      stop();
      observer?.disconnect();
      document.removeEventListener("visibilitychange", run);
    };
  }, [ref, targetMs]);

  if (targetMs === null) {
    return null;
  }

  const copy = blushCopy(language);
  const shared = cardCopy(language).countdown;
  const figure = (value: number): string => String(value).padStart(2, "0");
  const values =
    now?.kind === "counting"
      ? [figure(now.days), figure(now.hours), figure(now.minutes), figure(now.seconds)]
      : ["--", "--", "--", "--"];

  return (
    <section ref={ref} className={`${styles.countdown} ${styles.reveal} ${entered ? styles.revealIn : ""}`}>
      {now !== null && now.kind !== "counting" ? (
        <p className={styles.countingDown} style={fonts.italic}>
          {now.kind === "begun" ? shared.begun : shared.passed}
        </p>
      ) : (
        <>
          <p className={styles.countingDown} style={fonts.italic}>
            {copy.countingDown}
          </p>
          <div className={styles.rings} role="timer" aria-live="off">
            {copy.units.map((unit, index) => (
              <div key={unit} className={styles.count}>
                <span className={styles.countValue} style={fonts.heading}>
                  {values[index]}
                </span>
                <span className={styles.countLabel} style={fonts.label}>
                  {unit}
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
