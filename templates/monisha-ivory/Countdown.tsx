"use client";

import { useEffect, useRef, useState, type ReactElement } from "react";
import AddToCalendar from "@/components/card/AddToCalendar";
import { measure, type Countdown } from "@/components/card/sections/CountdownSection";
import { coverNameLine, eventInstant, resolveCoverNames } from "@/lib/cardFormat";
import { cardCopy } from "@/lib/cardLanguage";
import type { CalendarInvite } from "@/lib/calendar";
import type { Theme } from "@/lib/themes";
import styles from "@/templates/monisha-ivory/ivory.module.css";
import { celebrationDates, ivoryCopy, shortPlace, type IvoryFonts } from "@/templates/monisha-ivory/shared";
import { useEnter } from "@/templates/monisha-ivory/useEnter";
import type { CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";
import type { OccasionId } from "@/types/occasion";

/**
 * The countdown in four ivory tiles, the card's own "Add to calendar", and a
 * crimson ribbon under them with the names, the dates and the place running
 * along it.
 *
 * Counted by the card's own `measure`, once a second, and only while it is on
 * screen and the tab is in front; the ribbon stops with it. Before the first
 * count, which is only ever in the browser, every figure is a dash, so the
 * server's page and the first paint agree.
 */
export default function MonishaIvoryCountdown({
  draft,
  language,
  occasionId,
  invite,
  theme,
  fonts,
}: {
  draft: EventDraft;
  language: CardLanguage;
  occasionId: OccasionId;
  invite: CalendarInvite;
  theme: Theme;
  fonts: IvoryFonts;
}): ReactElement | null {
  const { ref, entered } = useEnter<HTMLElement>();
  const [now, setNow] = useState<Countdown | null>(null);
  const [running, setRunning] = useState<boolean>(false);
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
      const on = visible.current && document.visibilityState === "visible";
      setRunning(on);

      if (on) {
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

  const copy = ivoryCopy(language);
  const shared = cardCopy(language).countdown;
  const names = resolveCoverNames(draft, occasionId, language);
  const figure = (value: number): string => String(value).padStart(2, "0");
  const values =
    now?.kind === "counting"
      ? [figure(now.days), figure(now.hours), figure(now.minutes), figure(now.seconds)]
      : ["--", "--", "--", "--"];
  const ticker = [
    names.kind === "line" && names.isPlaceholder ? "" : coverNameLine(names),
    celebrationDates(draft, language)?.full ?? "",
    draft.venueName.trim(),
    shortPlace(draft.venueAddress),
  ].filter((item) => item.length > 0);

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
          <div className={styles.tiles} role="timer" aria-live="off">
            {copy.units.map((unit, index) => (
              <div key={unit} className={styles.tile}>
                <span className={styles.tileValue} style={{ ...fonts.heading, fontWeight: 700 }}>
                  {values[index]}
                </span>
                <span className={styles.tileLabel} style={fonts.label}>
                  {unit}
                </span>
              </div>
            ))}
          </div>
        </>
      )}

      <div className={styles.calendar} style={fonts.label}>
        <AddToCalendar draft={draft} occasionId={occasionId} invite={invite} theme={theme} language={language} />
      </div>

      {ticker.length > 0 ? (
        <div className={styles.ticker}>
          <p className="sr-only">{ticker.join(", ")}</p>
          {/* Two halves the same, so the second is where the first began when it starts over. */}
          <div
            aria-hidden="true"
            className={styles.tickerTrack}
            style={{ ...fonts.body, animationPlayState: running ? "running" : "paused" }}
          >
            {[0, 1].map((half) => (
              <span key={half} className={styles.tickerHalf}>
                {[...ticker, ...ticker].map((item, index) => (
                  <span key={index} className={styles.tickerItem}>
                    {item}
                    <span className={styles.tickerStar}>✦</span>
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
