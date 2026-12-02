"use client";

import { useEffect, useState, type CSSProperties, type ReactElement } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { calendarPageText, hasEventTime } from "@/lib/cardFormat";
import { cardCopy } from "@/lib/cardLanguage";
import { hasTimeline, timelineEntries, type TimelineEntry } from "@/lib/cardSections";
import { ART } from "@/templates/mulmul/art";
import styles from "@/templates/mulmul/mulmul.module.css";
import { mulmulCopy, scriptLeading, type MulmulFonts } from "@/templates/mulmul/shared";
import { useEnter } from "@/templates/mulmul/useEnter";
import type { CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";

/** The most blades the fan has; more functions than this are a plain list. */
const MAX_BLADES = 6;
/* How long the fan takes to spread, every blade's turn included: the first is chosen once it has. */
const SPREAD_MS = 700;

/**
 * How far each blade turns from upright, open, and how it lies closed:
 * spread evenly across an arc that widens with the number of blades, and
 * stacked nearly upright, each a degree or so off the last, when closed.
 */
function bladeAngles(count: number): { open: number[]; rest: number[] } {
  if (count === 1) {
    return { open: [0], rest: [0] };
  }

  const spread = Math.min(116, 46 + count * 13);

  return {
    open: Array.from({ length: count }, (_, index) => -spread / 2 + (spread * index) / (count - 1)),
    rest: Array.from({ length: count }, (_, index) => -7 + (14 * index) / (count - 1)),
  };
}

/** One function's name, day and time, and where. */
function FunctionWords({
  entry,
  language,
  fonts,
}: {
  entry: TimelineEntry;
  language: CardLanguage;
  fonts: MulmulFonts;
}): ReactElement {
  const page = calendarPageText(entry.date, entry.time, language);
  const venue = entry.venueName.trim();
  const address = entry.venueAddress.trim();

  return (
    <>
      <h3 className={styles.fanName} style={{ ...fonts.names, lineHeight: scriptLeading(language) }}>
        {entry.label.trim()}
      </h3>
      {page !== null ? (
        <p className={styles.fanWhen} style={fonts.heading}>
          {page.day} {page.month} {page.year}
          <span className={`${styles.fanSmall} block`}>
            {page.weekday}
            {page.time !== null && hasEventTime(entry.time) ? ` · ${page.time}` : ""}
          </span>
        </p>
      ) : null}
      {venue.length > 0 || address.length > 0 ? (
        <p className={styles.fanVenue} style={fonts.body}>
          {venue}
          {venue.length > 0 && address.length > 0 ? <br /> : null}
          {address.length > 0 ? <span style={{ color: "#7a5149" }}>{address}</span> : null}
        </p>
      ) : null}
    </>
  );
}

/**
 * Every function, earliest first (the card's own `timelineEntries`, the main
 * event among them), as the blades of a hand fan.
 *
 * CLOSED, the blades lie stacked, nearly upright, on their bamboo handles.
 * "Open the fan" spreads them from the foot of the handles, one after
 * another (rotation only, about 0.7s in all), and the first is chosen. A tap
 * on a blade lifts it a little along its handle and shows its function's
 * name, date, time and venue under the fan, with Previous and Next.
 *
 * One blade a function, up to six; more than six are a simple list. One
 * function alone is one blade, standing open, with its details under it.
 * Under reduced motion the fan is already open.
 *
 * Left out until the host has added a second function, as the shared card's
 * timeline is (hasTimeline): one event is not a running order.
 */
export default function MulmulFan({
  draft,
  language,
  fonts,
}: {
  draft: EventDraft;
  language: CardLanguage;
  fonts: MulmulFonts;
}): ReactElement | null {
  const { ref, entered } = useEnter<HTMLElement>();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [spread, setSpread] = useState<boolean>(false);
  const [chosen, setChosen] = useState<number | null>(null);

  const entries = hasTimeline(draft) ? timelineEntries(draft, language) : [];
  const count = entries.length;
  const single = count === 1;
  const open = spread || single || reducedMotion;

  /* Opened by the button: the first blade is chosen once they have all spread. */
  useEffect(() => {
    if (!spread || chosen !== null) {
      return;
    }

    const timer = window.setTimeout(() => setChosen(0), reducedMotion ? 0 : SPREAD_MS + (count - 1) * 60);

    return () => window.clearTimeout(timer);
  }, [spread, chosen, count, reducedMotion]);

  if (count === 0) {
    return null;
  }

  const copy = mulmulCopy(language);
  const heading = (
    <h2 className={`${styles.reveal} ${styles.heading}`} style={fonts.heading}>
      {cardCopy(language).timeline.heading}
    </h2>
  );

  if (count > MAX_BLADES) {
    return (
      <section ref={ref} className={`${styles.section} ${entered ? styles.revealIn : ""}`}>
        {heading}
        <ol className={`${styles.reveal} ${styles.fanList}`} style={{ transitionDelay: "120ms" }}>
          {entries.map((entry) => (
            <li key={entry.id} className={styles.fanDetail}>
              <FunctionWords entry={entry} language={language} fonts={fonts} />
            </li>
          ))}
        </ol>
      </section>
    );
  }

  const angles = bladeAngles(count);
  /* One function: shown at once. Otherwise the one tapped, or none until the fan is open. */
  const shown = single ? 0 : open ? (chosen ?? (reducedMotion ? 0 : null)) : null;

  const choose = (index: number): void => setChosen(index);

  return (
    <section ref={ref} className={`${styles.section} ${entered ? styles.revealIn : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={ART.corner}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        draggable={false}
        className={`${styles.corner} ${styles.cornerBottomLeft}`}
      />

      {heading}

      <div
        className={`${styles.reveal} ${styles.fan} ${open ? styles.fanOpen : ""}`}
        style={{ transitionDelay: "120ms" }}
        role="group"
        aria-label={cardCopy(language).timeline.heading}
      >
        {entries.map((entry, index) => {
          const lifted = shown === index;

          return (
            <div
              key={entry.id}
              className={`${styles.blade} ${lifted ? styles.bladeLifted : ""}`}
              style={
                {
                  "--mm-angle": `${angles.open[index]}deg`,
                  "--mm-rest": `${angles.rest[index]}deg`,
                  "--mm-delay": `${index * 60}ms`,
                  /* The chosen blade over its neighbours; the rest in their stacked order. */
                  zIndex: lifted ? count + 1 : index + 1,
                } as CSSProperties
              }
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ART.blade} alt="" loading="lazy" decoding="async" draggable={false} />
              <button
                type="button"
                className={styles.bladeHit}
                aria-label={entry.label.trim()}
                aria-pressed={lifted}
                tabIndex={open ? undefined : -1}
                onClick={() => choose(index)}
              />
            </div>
          );
        })}
      </div>

      <div className={`${styles.reveal} flex w-full flex-col items-center gap-3`} style={{ transitionDelay: "220ms" }}>
        {open ? null : (
          <button type="button" className={styles.button} style={fonts.heading} onClick={() => setSpread(true)}>
            {copy.openFan}
          </button>
        )}

        {shown !== null ? (
          <div key={shown} className={`${styles.fanDetail} ${styles.fanDetailIn}`} aria-live="polite">
            <FunctionWords entry={entries[shown]} language={language} fonts={fonts} />

            {single ? null : (
              <div className={`${styles.fanNav} mt-2`}>
                <button
                  type="button"
                  className={styles.ghost}
                  style={fonts.heading}
                  disabled={shown === 0}
                  onClick={() => choose(shown - 1)}
                >
                  {copy.previous}
                </button>
                <span className={styles.fanCount} style={fonts.body}>
                  {copy.ofCount(shown + 1, count)}
                </span>
                <button
                  type="button"
                  className={styles.ghost}
                  style={fonts.heading}
                  disabled={shown === count - 1}
                  onClick={() => choose(shown + 1)}
                >
                  {copy.next}
                </button>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
}
