"use client";

import { useEffect, useState, type ReactElement } from "react";
import AddToCalendar from "@/components/card/AddToCalendar";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import type { CalendarInvite } from "@/lib/calendar";
import { calendarPageText, hasEventTime } from "@/lib/cardFormat";
import { cardCopy } from "@/lib/cardLanguage";
import type { Theme } from "@/lib/themes";
import { ART } from "@/templates/mulmul/art";
import styles from "@/templates/mulmul/mulmul.module.css";
import { mulmulCopy, type MulmulFonts } from "@/templates/mulmul/shared";
import { useEnter } from "@/templates/mulmul/useEnter";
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
 * The date, on an ivory banner hanging from its brass rod.
 *
 * ROLLED UP until the guest unrolls it: only the cord, the rod and a slim
 * roll of cloth under it show, with "Unroll the date" where the cloth will
 * be. A tap on the button, or anywhere on the banner, unrolls it: the cloth
 * grows down from the rod (scaleY from its top, a soft ease, 0.9s) as the
 * roll drops to its foot, and the weekday, the day, the month and year and
 * the time are on it. Then the card's own "Add to calendar", and how many
 * days are left where the host has left the countdown on.
 *
 * The space the banner will take is kept from the start, so nothing below
 * it moves as it unrolls. Under reduced motion it hangs unrolled.
 *
 * "N days to go" is counted in the browser only, by the calendar day in
 * India, so the server's page and the first paint agree (it is not shown
 * until the banner is unrolled, which is only ever in the browser).
 *
 * Left out when the card has no date.
 */
export default function MulmulDateBanner({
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
  fonts: MulmulFonts;
  /** Whether the host has the countdown on: then the days left are said under the date. */
  countdown: boolean;
}): ReactElement | null {
  const { ref, entered } = useEnter<HTMLElement>();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [unrolled, setUnrolled] = useState<boolean>(false);
  const [days, setDays] = useState<number | null>(null);
  const copy = mulmulCopy(language);
  const page = calendarPageText(draft.eventDate, draft.eventTime, language);
  const open = unrolled || reducedMotion;

  useEffect(() => {
    if (!open || !countdown) {
      return;
    }

    setDays(daysBetween(todayInIndia(), draft.eventDate));
  }, [open, countdown, draft.eventDate]);

  if (page === null) {
    return null;
  }

  const time = page.time !== null && hasEventTime(draft.eventTime) ? page.time : null;

  return (
    <section ref={ref} className={`${styles.section} ${entered ? styles.revealIn : ""}`}>
      <h2 className={`${styles.reveal} ${styles.heading}`} style={fonts.heading}>
        {cardCopy(language).calendar.heading}
      </h2>

      <div className={`${styles.reveal} flex flex-col items-center gap-5`} style={{ transitionDelay: "120ms" }}>
        <div className={`${styles.banner} ${open ? styles.bannerOpen : ""}`}>
          <div aria-hidden="true" className={styles.bannerHead}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ART.banner} alt="" loading="lazy" decoding="async" draggable={false} />
          </div>
          <div aria-hidden="true" className={styles.bannerCloth}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ART.banner} alt="" loading="lazy" decoding="async" draggable={false} />
          </div>
          <span aria-hidden="true" className={styles.bannerRoll} />

          <div className={styles.bannerWords}>
            <p className={styles.bannerWeekday} style={fonts.heading}>
              {page.weekday}
            </p>
            <p className={styles.bannerDay} style={fonts.heading}>
              {page.day}
            </p>
            <p className={styles.bannerMonth} style={fonts.heading}>
              {page.month} {page.year}
            </p>
            {time !== null ? (
              <>
                <span aria-hidden="true" className={styles.bannerRule} />
                <p className={styles.bannerTime} style={fonts.body}>
                  {time}
                </p>
              </>
            ) : null}
          </div>

          {open ? null : (
            /* The whole banner takes the tap; the button on it says what it does. */
            <button type="button" className={styles.bannerTap} aria-expanded={false} onClick={() => setUnrolled(true)}>
              <span className={styles.button} style={fonts.heading}>
                {copy.unroll}
              </span>
            </button>
          )}
        </div>

        <div className={`${styles.afterDate} ${open ? styles.afterDateIn : ""}`}>
          <AddToCalendar draft={draft} theme={theme} invite={invite} occasionId={occasionId} language={language} />
          {countdown && days !== null && days >= 0 ? (
            <p
              className={styles.daysToGo}
              style={{
                ...fonts.names,
                lineHeight: language === "hi" ? 1.6 : 1.3,
              }}
            >
              {days === 0 ? copy.today : copy.daysToGo(days)}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
