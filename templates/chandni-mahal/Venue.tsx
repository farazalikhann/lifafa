"use client";

import type { ReactElement } from "react";
import { calendarPageText, directionsUrl, hasEventTime } from "@/lib/cardFormat";
import { ART } from "@/templates/chandni-mahal/art";
import styles from "@/templates/chandni-mahal/chandni.module.css";
import { chandniCopy, type ChandniFonts } from "@/templates/chandni-mahal/shared";
import { useEnter } from "@/templates/chandni-mahal/useEnter";
import { useLater } from "@/templates/chandni-mahal/useLater";
import type { CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";

/**
 * The venue, over a lake palace at night.
 *
 * The palace and its reflection are a band the width of the card; over the
 * dark water at its foot, on a soft gradient of the night, the venue's
 * name, its address, the date and the time. Under the band, "Open in Maps",
 * which goes where the card's own directions go (directionsUrl: the host's
 * Maps link or pin first, then the words).
 *
 * The words rise and fade in once as the band comes on screen. Left out when
 * the host has named no venue and given no address.
 */
export default function ChandniMahalVenue({
  draft,
  language,
  fonts,
}: {
  draft: EventDraft;
  language: CardLanguage;
  fonts: ChandniFonts;
}): ReactElement | null {
  const { ref, entered } = useEnter<HTMLElement>();
  const later = useLater();
  const name = draft.venueName.trim();
  const address = draft.venueAddress.trim();

  if (name.length === 0 && address.length === 0) {
    return null;
  }

  const copy = chandniCopy(language);
  const maps = directionsUrl(draft.venueName, draft.venueAddress, draft.venueMapsLink);
  const page = calendarPageText(draft.eventDate, draft.eventTime, language);
  const time = page !== null && page.time !== null && hasEventTime(draft.eventTime) ? page.time : null;
  /* With no name, the address is what the band says. */
  const title = name.length > 0 ? name : address;

  return (
    <section ref={ref} className={`${styles.band} ${entered ? styles.revealIn : ""}`}>
      <h2 className={`${styles.reveal} ${styles.heading} ${styles.bandHeading}`} style={fonts.heading}>
        {copy.venue}
      </h2>

      <div className={styles.lake}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={later ? ART.lake : undefined}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          draggable={false}
          className={styles.bandPicture}
        />
        <div className={styles.lakeShade} aria-hidden="true" />

        <div className={styles.lakeWords}>
          <p className={`${styles.reveal} ${styles.lakeName}`} style={{ ...fonts.heading, transitionDelay: "120ms" }}>
            {title}
          </p>
          {name.length > 0 && address.length > 0 ? (
            <p className={`${styles.reveal} ${styles.lakeAddress}`} style={{ ...fonts.body, transitionDelay: "200ms" }}>
              {address}
            </p>
          ) : null}
          {page !== null ? (
            <p className={`${styles.reveal} ${styles.lakeWhen}`} style={{ ...fonts.heading, transitionDelay: "280ms" }}>
              {page.weekday}, {page.day} {page.month} {page.year}
              {time !== null ? ` · ${time}` : ""}
            </p>
          ) : null}
        </div>
      </div>

      {maps !== null ? (
        <div className={`${styles.reveal} flex justify-center px-5 pt-5`} style={{ transitionDelay: "360ms" }}>
          <a href={maps} target="_blank" rel="noopener noreferrer" className={styles.button} style={fonts.heading}>
            {copy.openInMaps}
          </a>
        </div>
      ) : null}
    </section>
  );
}
