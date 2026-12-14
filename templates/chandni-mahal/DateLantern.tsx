"use client";

import { useEffect, useId, useState, type ReactElement } from "react";
import AddToCalendar from "@/components/card/AddToCalendar";
import type { CalendarInvite } from "@/lib/calendar";
import { calendarPageText, hasEventTime } from "@/lib/cardFormat";
import { cardCopy } from "@/lib/cardLanguage";
import type { Theme } from "@/lib/themes";
import { ART } from "@/templates/chandni-mahal/art";
import styles from "@/templates/chandni-mahal/chandni.module.css";
import { chandniCopy, scriptLeading, type ChandniFonts } from "@/templates/chandni-mahal/shared";
import { useEnter } from "@/templates/chandni-mahal/useEnter";
import { useLater } from "@/templates/chandni-mahal/useLater";
import type { CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";
import type { OccasionId } from "@/types/occasion";

/** Today, as a day in India (YYYY-MM-DD), which is the day the host's date is written in. */
function todayInIndia(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Whole days from one YYYY-MM-DD to another, by the calendar, with no clock in it. */
function daysBetween(from: string, to: string): number | null {
  const a = /^(\d{4})-(\d{2})-(\d{2})/.exec(from);
  const b = /^(\d{4})-(\d{2})-(\d{2})/.exec(to);

  if (a === null || b === null) {
    return null;
  }

  const start = Date.UTC(Number(a[1]), Number(a[2]) - 1, Number(a[3]));
  const end = Date.UTC(Number(b[1]), Number(b[2]) - 1, Number(b[3]));

  return Math.round((end - start) / 86_400_000);
}

/**
 * The paper sky lantern, drawn here: a tall shade of glowing paper, wider at
 * its head, its ribs showing, the wire ring and the flame at its open foot.
 * The glow round it is a still gradient; nothing in it moves.
 */
function SkyLantern(): ReactElement {
  const id = useId().replace(/:/g, "");

  return (
    <svg viewBox="0 0 200 262" aria-hidden="true" focusable="false" className={styles.skyPaper}>
      <defs>
        <radialGradient id={`${id}p`} cx="50%" cy="78%" r="78%">
          <stop offset="0%" stopColor="#fff6df" />
          <stop offset="38%" stopColor="#fbe0ab" />
          <stop offset="72%" stopColor="#f3c27a" />
          <stop offset="100%" stopColor="#d9924f" />
        </radialGradient>
        <radialGradient id={`${id}f`} cx="50%" cy="65%" r="60%">
          <stop offset="0%" stopColor="#fffbe8" />
          <stop offset="55%" stopColor="#ffd27a" />
          <stop offset="100%" stopColor="#f08a2c" />
        </radialGradient>
      </defs>
      <path
        d="M40 10 Q100 -2 160 10 Q174 12 173 27 L147 224 Q100 236 53 224 L27 27 Q26 12 40 10 Z"
        fill={`url(#${id}p)`}
      />
      {/* The paper's ribs, faint. */}
      <g fill="none" stroke="#b9772f" strokeOpacity="0.28" strokeWidth="1.2">
        <path d="M70 6 Q63 120 76 230" />
        <path d="M100 4 L100 233" />
        <path d="M130 6 Q137 120 124 230" />
        <path d="M30 60 Q100 52 170 60" />
      </g>
      <ellipse cx="100" cy="228" rx="47" ry="6" fill="none" stroke="#7a5a1e" strokeWidth="2.2" />
      <path d="M100 236 C95 244 94 252 100 259 C106 252 105 244 100 236 Z" fill={`url(#${id}f)`} />
    </svg>
  );
}

/**
 * The date, carried up on a glowing paper sky lantern.
 *
 * AS IT COMES ON SCREEN the lantern rises into view (translateY, with a
 * slight sway either way as it settles, about a second), carrying the
 * weekday, the day in large figures, the month and year, and the time. Then
 * the card's own "Add to calendar", and how many days are left where the
 * host has left the countdown on. Under reduced motion it is simply there,
 * faded in.
 *
 * "N days to go" is counted in the browser only, by the calendar day in
 * India, so the server's page and the first paint agree (it comes up after
 * the lantern, which is only ever in the browser).
 *
 * One of the two sections with roses at a corner. Left out when the card
 * has no date.
 */
export default function ChandniMahalDateLantern({
  draft,
  language,
  occasionId,
  invite,
  theme,
  fonts,
  countdown,
}: {
  draft: EventDraft;
  language: CardLanguage;
  occasionId: OccasionId;
  invite: CalendarInvite;
  theme: Theme;
  fonts: ChandniFonts;
  /** Whether the host has the countdown on: then the days left are said under the date. */
  countdown: boolean;
}): ReactElement | null {
  const { ref, entered } = useEnter<HTMLElement>();
  const later = useLater();
  const [days, setDays] = useState<number | null>(null);
  const copy = chandniCopy(language);
  const page = calendarPageText(draft.eventDate, draft.eventTime, language);

  useEffect(() => {
    if (!entered || !countdown) {
      return;
    }

    setDays(daysBetween(todayInIndia(), draft.eventDate));
  }, [entered, countdown, draft.eventDate]);

  if (page === null) {
    return null;
  }

  const time = page.time !== null && hasEventTime(draft.eventTime) ? page.time : null;

  return (
    <section ref={ref} className={`${styles.section} ${entered ? styles.revealIn : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={later ? ART.roses : undefined}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        draggable={false}
        className={`${styles.corner} ${styles.cornerTopRight}`}
      />

      <h2 className={`${styles.reveal} ${styles.heading}`} style={fonts.heading}>
        {cardCopy(language).calendar.heading}
      </h2>

      {/* The lantern's place is kept from the start, so nothing below it moves as it rises. */}
      <div className={styles.skyRoom}>
        <div className={`${styles.sky} ${entered ? styles.skyUp : ""}`}>
          <span aria-hidden="true" className={styles.skyHalo} />
          <SkyLantern />
          <div className={styles.skyWords}>
            <p className={styles.skyWeekday} style={fonts.heading}>
              {page.weekday}
            </p>
            <p className={styles.skyDay} style={fonts.heading}>
              {page.day}
            </p>
            <p className={styles.skyMonth} style={fonts.heading}>
              {page.month} {page.year}
            </p>
            {time !== null ? (
              <>
                <span aria-hidden="true" className={styles.skyRule} />
                <p className={styles.skyTime} style={fonts.body}>
                  {time}
                </p>
              </>
            ) : null}
          </div>
        </div>
      </div>

      <div className={`${styles.reveal} flex flex-col items-center gap-3`} style={{ transitionDelay: "900ms" }}>
        <AddToCalendar draft={draft} theme={theme} invite={invite} occasionId={occasionId} language={language} />
        {countdown && days !== null && days >= 0 ? (
          <p className={styles.daysToGo} style={{ ...fonts.names, lineHeight: scriptLeading(language) + 0.1 }}>
            {days === 0 ? copy.today : copy.daysToGo(days)}
          </p>
        ) : null}
      </div>
    </section>
  );
}
