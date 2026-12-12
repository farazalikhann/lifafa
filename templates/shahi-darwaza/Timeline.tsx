"use client";

import type { ReactElement } from "react";
import { calendarPageText, directionsUrl, hasEventTime } from "@/lib/cardFormat";
import { cardCopy } from "@/lib/cardLanguage";
import { hasTimeline, timelineEntries, type TimelineEntry } from "@/lib/cardSections";
import styles from "@/templates/shahi-darwaza/darwaza.module.css";
import {
  darwazaCopy,
  functionIcon,
  scriptLeading,
  type DarwazaFonts,
} from "@/templates/shahi-darwaza/shared";
import { useEnter } from "@/templates/shahi-darwaza/useEnter";
import { useNear } from "@/templates/shahi-darwaza/useNear";
import type { CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";

/**
 * One function: its gold icon by the thread, then its name, its day and time,
 * its note, where, and "Open in Maps" when it is somewhere of its own.
 */
function EventCard({
  entry,
  note,
  maps,
  language,
  fonts,
}: {
  entry: TimelineEntry;
  /** Its one-line note, trimmed; empty for none. */
  note: string;
  /** Directions to its own venue, or null when it has none of its own. */
  maps: string | null;
  language: CardLanguage;
  fonts: DarwazaFonts;
}): ReactElement {
  const { ref, entered } = useEnter<HTMLLIElement>();
  const page = calendarPageText(entry.date, entry.time, language);
  const venue = entry.venueName.trim();
  const address = entry.venueAddress.trim();

  return (
    <li ref={ref} className={`${styles.eventRow} ${entered ? styles.revealIn : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={functionIcon(entry.label)}
        alt=""
        loading="lazy"
        decoding="async"
        draggable={false}
        className={`${styles.reveal} ${styles.eventIcon}`}
      />
      <article className={`${styles.reveal} ${styles.eventCard}`} style={{ transitionDelay: "100ms" }}>
        <h3
          className="max-w-full text-[1.7rem] wrap-anywhere text-balance"
          style={{ ...fonts.names, lineHeight: scriptLeading(language), color: "#4a0f1a" }}
        >
          {entry.label.trim()}
        </h3>

        {page !== null ? (
          <p className="text-[0.95rem] leading-snug" style={fonts.heading}>
            {page.day} {page.month} {page.year}
            <span
              className={`block text-[0.74rem] ${language === "hi" ? "" : "tracking-[0.18em] uppercase"}`}
              style={{ color: "#8a5a1a" }}
            >
              {page.weekday}
              {page.time !== null && hasEventTime(entry.time) ? ` · ${page.time}` : ""}
            </span>
          </p>
        ) : null}

        {note.length > 0 ? (
          <p
            className="text-[0.88rem] leading-snug italic wrap-anywhere text-pretty"
            style={{ ...fonts.body, color: "#6e3a3a" }}
          >
            {note}
          </p>
        ) : null}

        {venue.length > 0 || address.length > 0 ? (
          <p className="mt-1 text-[0.88rem] leading-snug wrap-anywhere text-pretty" style={fonts.body}>
            {venue}
            {venue.length > 0 && address.length > 0 ? <br /> : null}
            {address.length > 0 ? <span style={{ color: "#6e3a3a" }}>{address}</span> : null}
          </p>
        ) : null}

        {maps !== null ? (
          <a
            href={maps}
            target="_blank"
            rel="noopener noreferrer"
            className={`${styles.mapsButton} self-start`}
            style={fonts.heading}
            aria-label={`${darwazaCopy(language).openInMaps}: ${venue.length > 0 ? venue : entry.label.trim()}`}
          >
            {darwazaCopy(language).openInMaps}
          </a>
        ) : null}
      </article>
    </li>
  );
}

/** The same words, whatever their case or the spaces round them. */
function sameWords(a: string | undefined, b: string | undefined): boolean {
  return (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();
}

/**
 * Directions to a function's own venue, or null.
 *
 * The main event's venue has its button in the venue section, so its row has
 * none; nor does a function held where the main event is (the same name and
 * address, and no pin of its own that differs). Any other function with a
 * venue, an address or a pin gets one, to where the card's directions go
 * (directionsUrl: its own Maps link or pin first, then the words).
 */
function ownVenueMaps(entry: TimelineEntry, draft: EventDraft): string | null {
  if (entry.id === "primary") {
    return null;
  }

  const ownPin = (entry.mapsLink ?? "").trim().length > 0 && !sameWords(entry.mapsLink, draft.venueMapsLink);
  const elsewhere =
    !sameWords(entry.venueName, draft.venueName) || !sameWords(entry.venueAddress, draft.venueAddress);

  return ownPin || elsewhere ? directionsUrl(entry.venueName, entry.venueAddress, entry.mapsLink) : null;
}

/**
 * Every function, earliest first, down a silk thread with a tassel at its
 * foot: the card's own `timelineEntries`, the main event among them.
 *
 * THE THREAD GROWS WITH THE SCROLL, down from its top, where the browser can
 * tie an animation to the scroll itself (animation-timeline: view(), run by
 * the browser off the main thread); elsewhere it grows once as the list
 * comes on screen. Its picture is cut so the tassel keeps its shape however
 * long the list is (`.thread`), and given only a screen ahead (useNear).
 *
 * Left out until the host has added a second function, as the shared card's
 * timeline is (hasTimeline): one event is not a running order.
 */
export default function ShahiDarwazaTimeline({
  draft,
  language,
  fonts,
}: {
  draft: EventDraft;
  language: CardLanguage;
  fonts: DarwazaFonts;
}): ReactElement | null {
  const heading = useEnter<HTMLHeadingElement>();
  const list = useEnter<HTMLDivElement>();
  const near = useNear<HTMLDivElement>();

  if (!hasTimeline(draft)) {
    return null;
  }

  const entries = timelineEntries(draft, language);

  return (
    <section className={styles.section}>
      <h2
        ref={heading.ref}
        className={`${styles.heading} ${styles.reveal} ${heading.entered ? styles.revealIn : ""}`}
        style={fonts.heading}
      >
        {cardCopy(language).timeline.heading}
      </h2>

      <div
        ref={(element) => {
          list.ref.current = element;
          near.ref.current = element;
        }}
        className={`${styles.timeline} ${list.entered ? styles.timelineIn : ""}`}
      >
        <span aria-hidden="true" className={`${styles.thread} ${near.near ? styles.threadArt : ""}`} />
        <ol className="flex flex-col gap-5">
          {entries.map((entry) => (
            <EventCard
              key={entry.id}
              entry={entry}
              note={(entry.id === "primary" ? draft.eventNote : entry.note)?.trim() ?? ""}
              maps={ownVenueMaps(entry, draft)}
              language={language}
              fonts={fonts}
            />
          ))}
        </ol>
      </div>
    </section>
  );
}
