"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactElement,
} from "react";
import { useCardStill } from "@/hooks/useCardStill";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import CouplePicture from "@/templates/monisha-ivory/CouplePicture";
import styles from "@/templates/monisha-ivory/ivory.module.css";
import { SectionHead } from "@/templates/monisha-ivory/Motifs";
import { PetalBurst } from "@/templates/monisha-ivory/Petals";
import {
  celebrationDates,
  ivoryCopy,
  scriptLeading,
  shortPlace,
  type IvoryFonts,
} from "@/templates/monisha-ivory/shared";
import { useEnter } from "@/templates/monisha-ivory/useEnter";
import type { CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";

/* How far the rope has to come down to count as pulled, and how far it gives. */
const PULLED_PX = 22;
const GIVE_PX = 44;
const UNROLL_MS = 1100;
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
/* The rope's length before it is pulled and after, and the scroll's lower rod, as in ivory.module.css. */
const CORD_LONG = 56;
const CORD_SHORT = 24;
const ROD_FOOT = 14;
const BURST_GONE_MS = 4800;

/**
 * Save the date: a gold rod with a rope under it, which the bride and groom
 * pull. A tap anywhere on them, a drag down on the rope, or Enter, and an
 * ivory scroll unrolls from the rod with the dates and the place on it.
 *
 * UNROLLED WITH TRANSFORMS ALONE. The section takes its opened height in one
 * step, and everything that moved is at once drawn back where it was and let
 * down from there: the paper slides out of a window (the window down, the
 * paper inside it the other way, so the words stay still and are uncovered),
 * and the rod, the rope, the couple and the sections after this one come
 * down with its edge. Measured once, on the pull.
 *
 * Under reduced motion it is simply open once tapped. On a still (the printed
 * copy) it is open from the start.
 */
export default function MonishaIvorySaveDate({
  draft,
  language,
  fonts,
}: {
  draft: EventDraft;
  language: CardLanguage;
  fonts: IvoryFonts;
}): ReactElement | null {
  const { ref, entered } = useEnter<HTMLElement>();
  const still = useCardStill();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [pulled, setPulled] = useState<boolean>(false);
  const [burst, setBurst] = useState<boolean>(false);
  const open = pulled || still;
  const windowRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const belowRef = useRef<HTMLDivElement>(null);
  const cordRef = useRef<HTMLSpanElement>(null);
  const coupleRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; y: number; by: number } | null>(null);
  /* A drag that was let go of too soon still ends in a click, which would open it. */
  const dragged = useRef<boolean>(false);

  useLayoutEffect(() => {
    const paper = paperRef.current;
    const section = ref.current;

    if (!pulled || reducedMotion || paper === null || section === null || typeof paper.animate !== "function") {
      return;
    }

    const height = paper.offsetHeight;
    const timing: KeyframeAnimationOptions = { duration: UNROLL_MS, easing: EASE };
    const slide = (element: Element | null, from: number): void => {
      element?.animate([{ transform: `translate3d(0, ${from}px, 0)` }, { transform: "none" }], timing);
    };
    const given = drag.current?.by ?? 0;

    /* The window comes down as the paper in it goes up: the words hold still. */
    slide(windowRef.current, -height);
    slide(paper, height);
    slide(belowRef.current, -height);
    /* The rope starts as long as it was, now from under the lower rod, and takes up the rest. */
    slide(coupleRef.current, CORD_LONG - CORD_SHORT - ROD_FOOT + given);
    cordRef.current?.animate(
      [{ transform: `scaleY(${(CORD_LONG - ROD_FOOT + given) / CORD_SHORT})` }, { transform: "none" }],
      timing,
    );

    /* The sections after this one, as far as a screen can show them. */
    const grew = height + ROD_FOOT - (CORD_LONG - CORD_SHORT);
    let next = section.closest("[data-mi-block]")?.nextElementSibling ?? null;

    for (let count = 0; next !== null && count < 2; count += 1) {
      slide(next, -grew);
      next = next.nextElementSibling;
    }
  }, [pulled, reducedMotion, ref]);

  useEffect(() => {
    if (!burst) {
      return;
    }

    const timer = window.setTimeout(() => setBurst(false), BURST_GONE_MS);

    return () => window.clearTimeout(timer);
  }, [burst]);

  const dates = celebrationDates(draft, language);

  if (dates === null) {
    return null;
  }

  const copy = ivoryCopy(language);
  const venue = draft.venueName.trim();
  const place = shortPlace(draft.venueAddress);

  const pull = (): void => {
    if (open) {
      return;
    }

    setPulled(true);
    setBurst(!reducedMotion);
  };

  /* ───── The rope, followed while it is held: one transform each on the rope and the couple. ───── */

  const give = (by: number, ease: boolean): void => {
    const transition = ease ? `transform 260ms ${EASE}` : "none";

    if (cordRef.current !== null) {
      cordRef.current.style.transition = transition;
      cordRef.current.style.transform = by === 0 ? "" : `scaleY(${(CORD_LONG + by) / CORD_LONG})`;
    }

    if (coupleRef.current !== null) {
      coupleRef.current.style.transition = transition;
      coupleRef.current.style.transform = by === 0 ? "" : `translate3d(0, ${by}px, 0)`;
    }
  };

  const onDown = (event: PointerEvent<HTMLSpanElement>): void => {
    if (open) {
      return;
    }

    drag.current = { id: event.pointerId, y: event.clientY, by: 0 };
    dragged.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onMove = (event: PointerEvent<HTMLSpanElement>): void => {
    if (drag.current?.id !== event.pointerId) {
      return;
    }

    /* It gives less the further it comes, as a rope with a weight on it does. */
    const down = Math.max(0, event.clientY - drag.current.y);
    drag.current.by = GIVE_PX * (1 - Math.exp(-down / GIVE_PX));
    dragged.current = dragged.current || down > 6;
    give(drag.current.by, false);
  };

  const onUp = (event: PointerEvent<HTMLSpanElement>): void => {
    if (drag.current?.id !== event.pointerId) {
      return;
    }

    if (drag.current.by >= PULLED_PX) {
      /* The unroll starts from where the rope was let go (read in the layout effect). */
      give(0, false);
      pull();
      return;
    }

    drag.current = null;
    give(0, true);
  };

  const onClick = (): void => {
    if (dragged.current) {
      dragged.current = false;
      return;
    }

    pull();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      pull();
    }
  };

  return (
    <section ref={ref} className={`${styles.section} ${styles.reveal} ${entered ? styles.revealIn : ""}`}>
      <SectionHead kicker={still ? copy.celebrations : copy.saveTheDate} fonts={fonts}>
        {still ? copy.saveTheDate : copy.pullToReveal}
      </SectionHead>

      {burst ? (
        <div aria-hidden="true" className={styles.sectionBurst}>
          <PetalBurst count={6} />
        </div>
      ) : null}

      <div className={styles.saveDate}>
        <div aria-hidden="true" className={styles.rod}>
          <span className={styles.rodKnob} />
          <span className={styles.rodKnob} />
        </div>

        {open ? (
          <div ref={windowRef} className={styles.scrollWindow}>
            <div ref={paperRef} className={styles.scrollPaper} aria-live="polite">
              <p className={styles.scrollRange} style={fonts.label}>
                {dates.short}
              </p>
              <p className={styles.scrollDays} style={{ ...fonts.heading, fontWeight: 700 }}>
                {dates.days}
              </p>
              <p className={styles.scrollMonth} style={{ ...fonts.names, lineHeight: scriptLeading(language) }}>
                {dates.month}
              </p>
              <p className={styles.scrollYear} style={fonts.label}>
                {dates.year}
              </p>
              {venue.length > 0 ? (
                <>
                  <span aria-hidden="true" className={styles.scrollRule} />
                  <p className={styles.scrollVenue} style={fonts.italic}>
                    {copy.celebrationsAt}
                    <br />
                    <strong>{venue}</strong>
                    {place.length > 0 ? `, ${place}` : null}
                  </p>
                </>
              ) : null}
            </div>
          </div>
        ) : null}

        <div ref={belowRef} className={styles.scrollBelow}>
          {open ? <div aria-hidden="true" className={`${styles.rod} ${styles.rodFoot}`} /> : null}

          <div
            className={`${styles.rope} ${open ? styles.ropePulled : ""}`}
            {...(open
              ? null
              : { role: "button", tabIndex: 0, "aria-label": copy.pullHint, onClick, onKeyDown })}
          >
            <span
              aria-hidden="true"
              className={styles.cordGrip}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
            >
              <span ref={cordRef} className={styles.cord} />
            </span>
            <div ref={coupleRef} className={styles.couple}>
              <CouplePicture />
              {still ? null : (
                <p className={`${styles.ropeHint} ${open ? "" : styles.softPulse}`} style={fonts.label}>
                  {open ? copy.revealed(dates.full) : copy.pullHint}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
