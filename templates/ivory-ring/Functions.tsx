"use client";

import type { ReactElement } from "react";
import { directionsUrl } from "@/lib/cardFormat";
import { cardCopy } from "@/lib/cardLanguage";
import { timelineEntries } from "@/lib/cardSections";
import { GLASSES, RINGS_TRAY } from "@/templates/ivory-ring/art";
import styles from "@/templates/ivory-ring/ring.module.css";
import {
  dayLine,
  functionPicture,
  ringCopy,
  scriptLeading,
  timeLine,
  venueLine,
  type RingFonts,
} from "@/templates/ivory-ring/shared";
import { SectionHead } from "@/templates/ivory-ring/Sprig";
import { useEnter } from "@/templates/ivory-ring/useEnter";
import type { CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";

/**
 * The functions, earliest first, each on a sheet of its own under a still
 * life: two rings on a tray for the ceremony, two coupe glasses for an
 * evening. A link that shows one function (lib/inviteLinks.ts) is handed a
 * draft with that one alone, and so is this.
 */
export default function IvoryRingFunctions({
  draft,
  language,
  fonts,
}: {
  draft: EventDraft;
  language: CardLanguage;
  fonts: RingFonts;
}): ReactElement | null {
  const { ref, entered } = useEnter<HTMLElement>();
  const entries = timelineEntries(draft, language).filter((entry) => entry.label.trim().length > 0);

  if (entries.length === 0) {
    return null;
  }

  const copy = ringCopy(language);

  return (
    <section ref={ref} className={`${styles.section} ${styles.reveal} ${entered ? styles.revealIn : ""}`}>
      <SectionHead fonts={fonts} leading={scriptLeading(language)}>
        {entries.length === 1 ? copy.celebration : copy.celebrations}
      </SectionHead>

      <div className={styles.functions}>
        {entries.map((entry) => {
          const picture = functionPicture(entry.label, entry.time);
          const venue = venueLine(entry.venueName, entry.venueAddress);
          const elsewhere = venue.length > 0 && venue !== venueLine(draft.venueName, draft.venueAddress);
          const maps = elsewhere ? directionsUrl(entry.venueName, entry.venueAddress, entry.mapsLink) : null;
          const day = dayLine(entry.date, language);
          const time = timeLine(entry.date, entry.time, language);

          return (
            <article key={entry.id} className={styles.sheet}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={picture === "glasses" ? GLASSES : RINGS_TRAY}
                alt=""
                width={900}
                height={720}
                loading="lazy"
                decoding="async"
                draggable={false}
                className={styles.sheetPicture}
              />
              <h3 className={styles.functionName} style={fonts.heading}>
                {entry.label}
              </h3>
              <span aria-hidden="true" className={styles.hairline} />
              {day !== null ? (
                <p className={styles.functionDay} style={fonts.label}>
                  {day}
                </p>
              ) : null}
              <p className={styles.functionTime} style={fonts.italic}>
                {time ?? copy.timeToBeAnnounced}
              </p>
              {venue.length > 0 ? (
                <p className={styles.functionVenue} style={fonts.body}>
                  {venue}
                </p>
              ) : null}
              {(entry.note?.trim() ?? "").length > 0 ? (
                <p className={styles.functionNote} style={fonts.italic}>
                  {entry.note}
                </p>
              ) : null}
              {maps !== null ? (
                <a href={maps} target="_blank" rel="noopener noreferrer" className={styles.functionMaps} style={fonts.label}>
                  {cardCopy(language).timeline.directions}
                </a>
              ) : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}
