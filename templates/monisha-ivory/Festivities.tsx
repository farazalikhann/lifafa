"use client";

import type { ReactElement } from "react";
import { useCardStill } from "@/hooks/useCardStill";
import { calendarPageText, directionsUrl, formatWhen } from "@/lib/cardFormat";
import { cardCopy } from "@/lib/cardLanguage";
import { timelineEntries } from "@/lib/cardSections";
import styles from "@/templates/monisha-ivory/ivory.module.css";
import { SectionHead } from "@/templates/monisha-ivory/Motifs";
import { ivoryCopy, venueLine, type IvoryFonts } from "@/templates/monisha-ivory/shared";
import { useCarousel } from "@/templates/monisha-ivory/useCarousel";
import { useEnter } from "@/templates/monisha-ivory/useEnter";
import type { CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";

/* Haldi gold, crimson and plum, over and over. */
const COLOURS = [styles.gold, styles.crimson, styles.plum] as const;

/**
 * The functions, earliest first, as cards to swipe: each one's name over a
 * mandala in its own colour, then its day, its time and where it is.
 *
 * A function the host has set no time for says so ("Time to be announced"),
 * and one held somewhere other than the main venue has its own directions.
 */
export default function MonishaIvoryFestivities({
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
  const entries = timelineEntries(draft, language).filter((entry) => entry.label.trim().length > 0);
  const { ref: row, active, goTo } = useCarousel(entries.length);

  if (entries.length === 0) {
    return null;
  }

  const copy = ivoryCopy(language);

  return (
    <section ref={ref} className={`${styles.carouselSection} ${styles.reveal} ${entered ? styles.revealIn : ""}`}>
      <SectionHead kicker={copy.celebrations} fonts={fonts}>
        {copy.festivities}
      </SectionHead>

      <div
        ref={row}
        className={`${styles.carousel} ${still ? styles.carouselStill : ""} ${entries.length === 1 ? styles.carouselOne : ""}`}
        role="group"
        aria-label={copy.festivities}
        tabIndex={entries.length > 1 && !still ? 0 : undefined}
      >
        {entries.map((entry, index) => {
          const venue = venueLine(entry.venueName, entry.venueAddress);
          const elsewhere = venue.length > 0 && venue !== venueLine(draft.venueName, draft.venueAddress);
          const maps = elsewhere ? directionsUrl(entry.venueName, entry.venueAddress, entry.mapsLink) : null;
          const day = formatWhen(entry.date, "", language);
          const time = calendarPageText(entry.date, entry.time, language)?.time ?? null;

          return (
            <article key={entry.id} className={`${styles.functionCard} ${COLOURS[index % COLOURS.length]}`}>
              <div aria-hidden="true" className={styles.functionTop}>
                <svg viewBox="0 0 200 200" className={styles.functionMandala}>
                  <g fill="none" stroke="#FFF8E7">
                    <circle cx="100" cy="100" r="78" strokeWidth="1.2" />
                    <circle cx="100" cy="100" r="56" />
                    <polygon points="100,18 118,52 156,42 142,78 176,100 142,122 156,158 118,148 100,182 82,148 44,158 58,122 24,100 58,78 44,42 82,52" />
                  </g>
                </svg>
                <span className={styles.functionName} style={fonts.heading}>
                  {entry.label}
                </span>
              </div>
              <div className={styles.functionBody}>
                {day !== null ? (
                  <p className={styles.functionDay} style={fonts.label}>
                    {day}
                  </p>
                ) : null}
                <h3 className={styles.functionTitle} style={{ ...fonts.heading, fontWeight: 600 }}>
                  {entry.label}
                </h3>
                <p className={styles.functionTime} style={time === null ? fonts.italic : fonts.label}>
                  {time ?? copy.timeToBeAnnounced}
                </p>
                {venue.length > 0 ? (
                  <p className={styles.functionVenue} style={fonts.body}>
                    {venue}
                  </p>
                ) : null}
                {(entry.note?.trim() ?? "").length > 0 ? (
                  <p className={styles.functionVenue} style={fonts.italic}>
                    {entry.note}
                  </p>
                ) : null}
                {maps !== null ? (
                  <a href={maps} target="_blank" rel="noopener noreferrer" className={styles.functionMaps} style={fonts.label}>
                    {cardCopy(language).timeline.directions}
                  </a>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>

      {entries.length > 1 && !still ? (
        <>
          <div className={styles.dots}>
            {entries.map((entry, index) => (
              <button
                key={entry.id}
                type="button"
                className={`${styles.dot} ${index === active ? styles.dotActive : ""}`}
                aria-label={entry.label}
                aria-current={index === active ? "true" : undefined}
                onClick={() => goTo(index)}
              />
            ))}
          </div>
          <p aria-hidden="true" className={styles.swipe} style={fonts.label}>
            {copy.swipe}
          </p>
        </>
      ) : null}
    </section>
  );
}
