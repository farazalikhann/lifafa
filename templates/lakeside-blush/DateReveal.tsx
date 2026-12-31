"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactElement } from "react";
import AddToCalendar from "@/components/card/AddToCalendar";
import { useCardStill } from "@/hooks/useCardStill";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import type { CalendarInvite } from "@/lib/calendar";
import { calendarPageText } from "@/lib/cardFormat";
import type { Theme } from "@/lib/themes";
import styles from "@/templates/lakeside-blush/blush.module.css";
import RingMark from "@/templates/lakeside-blush/RingMark";
import { blushCopy, scriptLeading, timeLine, type BlushFonts } from "@/templates/lakeside-blush/shared";
import { SectionHead } from "@/templates/lakeside-blush/Sprig";
import { useEnter } from "@/templates/lakeside-blush/useEnter";
import type { CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";
import type { OccasionId } from "@/types/occasion";

/* The ring's own width with its margins, and how much of the way across counts as slid. */
const HANDLE_PX = 68;
const DONE = 0.55;
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const REST_MS = 520;

/**
 * The date, under a band of ivory satin with a ring at its left end. The
 * guest slides the ring across, the satin goes with it, and the date is what
 * was under it. Let go past the middle and it finishes by itself; a tap or
 * Enter slides it all the way.
 *
 * A drag up or down still scrolls the page (touch-action: pan-y). Two
 * transforms follow the finger, nothing else. Under reduced motion the satin
 * fades instead. On a still (the printed copy) it is not there.
 */
export default function LakesideBlushDate({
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
  fonts: BlushFonts;
}): ReactElement | null {
  const { ref, entered } = useEnter<HTMLElement>();
  const still = useCardStill();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [open, setOpen] = useState<boolean>(false);
  const [gone, setGone] = useState<boolean>(false);
  const bandRef = useRef<HTMLDivElement>(null);
  const satinRef = useRef<HTMLSpanElement>(null);
  const handleRef = useRef<HTMLSpanElement>(null);
  const drag = useRef<{ id: number; from: number; at: number } | null>(null);
  const dragged = useRef<boolean>(false);

  useEffect(() => {
    if (!open) {
      return;
    }

    const timer = window.setTimeout(() => setGone(true), reducedMotion ? 320 : REST_MS + 420);

    return () => window.clearTimeout(timer);
  }, [open, reducedMotion]);

  const page = calendarPageText(draft.eventDate, "", language);

  if (page === null) {
    return null;
  }

  const copy = blushCopy(language);
  const time = timeLine(draft.eventDate, draft.eventTime, language);
  const shown = open || still;

  const way = (): number => Math.max(1, (bandRef.current?.clientWidth ?? 320) - HANDLE_PX);

  const place = (x: number, ease: boolean): void => {
    const transition = ease ? `transform ${REST_MS}ms ${EASE}` : "none";

    if (handleRef.current !== null) {
      handleRef.current.style.transition = transition;
      handleRef.current.style.transform = `translate3d(${x}px, 0, 0)`;
    }

    if (satinRef.current !== null) {
      satinRef.current.style.transition = transition;
      satinRef.current.style.transform = `translate3d(${x}px, 0, 0)`;
    }
  };

  const finish = (): void => {
    if (shown) {
      return;
    }

    if (!reducedMotion) {
      place(way(), true);

      if (satinRef.current !== null) {
        satinRef.current.style.transform = `translate3d(${way() + HANDLE_PX}px, 0, 0)`;
      }

      if (typeof navigator.vibrate === "function") {
        try {
          navigator.vibrate(10);
        } catch {
          /* Slid without a tick. */
        }
      }
    }

    setOpen(true);
  };

  const onDown = (event: PointerEvent<HTMLDivElement>): void => {
    if (shown || reducedMotion) {
      return;
    }

    drag.current = { id: event.pointerId, from: event.clientX, at: 0 };
    dragged.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (drag.current?.id !== event.pointerId) {
      return;
    }

    drag.current.at = Math.min(way(), Math.max(0, event.clientX - drag.current.from));
    dragged.current = dragged.current || drag.current.at > 6;
    place(drag.current.at, false);
  };

  const onUp = (event: PointerEvent<HTMLDivElement>): void => {
    if (drag.current?.id !== event.pointerId) {
      return;
    }

    const { at } = drag.current;
    drag.current = null;

    if (at / way() >= DONE) {
      finish();
    } else if (at > 0) {
      place(0, true);
    }
  };

  const onClick = (): void => {
    /* A drag let go of too soon still ends in a click. */
    if (dragged.current) {
      dragged.current = false;
      return;
    }

    finish();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      finish();
    }
  };

  return (
    <section ref={ref} className={`${styles.section} ${styles.reveal} ${entered ? styles.revealIn : ""}`}>
      <SectionHead fonts={fonts} leading={scriptLeading(language)}>
        {copy.theDate}
      </SectionHead>

      <div
        ref={bandRef}
        className={`${styles.band} ${shown ? styles.bandOpen : ""}`}
        {...(shown
          ? null
          : {
              role: "button",
              tabIndex: 0,
              "aria-label": copy.slideHint,
              onPointerDown: onDown,
              onPointerMove: onMove,
              onPointerUp: onUp,
              onPointerCancel: onUp,
              onClick,
              onKeyDown,
            })}
      >
        <div className={styles.date} aria-live="polite" aria-hidden={shown ? undefined : true}>
          <span className={styles.dateSide} style={fonts.label}>
            {page.weekday}
          </span>
          <span className={styles.dateDay} style={fonts.heading}>
            {page.day}
          </span>
          <span className={styles.dateSide} style={fonts.label}>
            {page.month}
            <br />
            {page.year}
          </span>
        </div>

        {still || gone ? null : (
          <>
            <span ref={satinRef} aria-hidden="true" className={`${styles.satin} ${open && reducedMotion ? styles.fadeOut : ""}`}>
              <span className={styles.satinWords} style={fonts.italic}>
                {copy.slide}
                <span className={styles.chevrons}>
                  <i />
                  <i />
                  <i />
                </span>
              </span>
            </span>
            <span
              ref={handleRef}
              aria-hidden="true"
              className={`${styles.handle} ${open ? styles.handleDone : ""}`}
            >
              <span className={open ? undefined : styles.handleHint}>
                <RingMark className={styles.handleRing} />
              </span>
            </span>
          </>
        )}
      </div>

      <div>
        {time !== null ? (
          <p className={styles.dateTime} style={fonts.italic}>
            {time}
          </p>
        ) : null}
        <div className={styles.calendar} style={fonts.label}>
          <AddToCalendar draft={draft} occasionId={occasionId} invite={invite} theme={theme} language={language} />
        </div>
      </div>
    </section>
  );
}
