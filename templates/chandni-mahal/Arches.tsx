"use client";

import { useEffect, useRef, useState, type ReactElement } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { calendarPageText } from "@/lib/cardFormat";
import { cardCopy } from "@/lib/cardLanguage";
import type { TimelineEntry } from "@/lib/cardSections";
import { ART, ARCH } from "@/templates/chandni-mahal/art";
import styles from "@/templates/chandni-mahal/chandni.module.css";
import { archEntries, noteOf, ownVenueMaps } from "@/templates/chandni-mahal/sections";
import { chandniCopy, scriptLeading, type ChandniFonts } from "@/templates/chandni-mahal/shared";
import { useEnter } from "@/templates/chandni-mahal/useEnter";
import { useFit } from "@/templates/chandni-mahal/useFit";
import { useLater } from "@/templates/chandni-mahal/useLater";
import { useShown } from "@/templates/chandni-mahal/useShown";
import type { CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";

/* The smallest an arch's words are set (a share of their size) before its note and address go under it. */
const READABLE_FIT = 0.8;

/**
 * One arch: the glowing carved arch with its fairy lights, the night laid in
 * its open middle, and the function written there: its name, its day and
 * date, the time, its note, where, and its own "Open in Maps" when it is
 * held somewhere of its own. The words are set smaller until they fit the
 * arch's middle (useFit), but not past READABLE_FIT: words that still spill
 * there have their note and address set under the arch, in a small panel.
 */
function Arch({
  entry,
  name,
  note,
  maps,
  index,
  count,
  active,
  twinkle,
  later,
  language,
  fonts,
}: {
  entry: TimelineEntry;
  /** Its name as written; empty for a lone main event the host never named. */
  name: string;
  note: string;
  maps: string | null;
  index: number;
  count: number;
  /** The arch in the middle of the row: full size, lit, its lights twinkling. */
  active: boolean;
  /** Whether its lights may twinkle now: on screen, in a tab being looked at, and the middle arch. */
  twinkle: boolean;
  later: boolean;
  language: CardLanguage;
  fonts: ChandniFonts;
}): ReactElement {
  const copy = chandniCopy(language);
  const page = calendarPageText(entry.date, entry.time, language);
  const venue = entry.venueName.trim();
  const address = entry.venueAddress.trim();
  const words = `${name}|${entry.date}|${entry.time}|${note}|${venue}|${address}|${maps ?? ""}|${language}`;
  /*
    Words too many for the arch's middle at a size still easy to read (a long
    note and address on a narrow phone): the note and the address are set
    under the arch instead, and the rest fitted in it. Kept for these words.
  */
  const [spilledFor, setSpilledFor] = useState<string | null>(null);
  const movable = note.length > 0 || address.length > 0;
  const spilled = movable && spilledFor === words;
  const fitRef = useFit<HTMLDivElement>(
    `${words}|${spilled}`,
    movable && !spilled ? { min: READABLE_FIT, onSpill: () => setSpilledFor(words) } : {},
  );

  return (
    <article
      data-arch={index}
      aria-label={count > 1 ? `${name.length > 0 ? name : copy.ofCount(index + 1, count)}` : undefined}
      className={`${styles.archItem} ${active ? styles.archActive : ""}`}
    >
      <div className={styles.archFrame}>
        <span aria-hidden="true" className={styles.archFill} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={later ? ART.arch : undefined}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          draggable={false}
          className={styles.archPicture}
        />

        {/* The brightest of its fairy lights, twinkling: opacity only, and only while it can be seen. */}
        <span aria-hidden="true" className={`${styles.archLights} ${twinkle ? "" : styles.lightsPaused}`}>
          {ARCH.lights.map(([x, y], light) => (
            <span
              key={light}
              className={styles.archLight}
              style={{
                left: `${x * 100}%`,
                top: `${y * 100}%`,
                animationDelay: `${-((light * 0.53) % 2.6).toFixed(2)}s`,
              }}
            />
          ))}
        </span>

        <div ref={fitRef} className={styles.archWords}>
          {name.length > 0 ? (
            <h3 className={styles.archName} style={{ ...fonts.names, lineHeight: scriptLeading(language) }}>
              {name}
            </h3>
          ) : null}

          {page !== null ? (
            <p className={styles.archDate} style={fonts.heading}>
              {page.day} {page.month} {page.year}
              <span className={styles.archSmall}>
                {page.weekday}
                {page.time !== null ? ` · ${page.time}` : ""}
              </span>
            </p>
          ) : null}

          {note.length > 0 && !spilled ? (
            <p className={styles.archNote} style={fonts.body}>
              {note}
            </p>
          ) : null}

          {venue.length > 0 || (address.length > 0 && !spilled) ? (
            <p className={styles.archVenue} style={fonts.body}>
              {venue}
              {venue.length > 0 && address.length > 0 && !spilled ? <br /> : null}
              {address.length > 0 && !spilled ? <span className={styles.archAddress}>{address}</span> : null}
            </p>
          ) : null}

          {maps !== null ? (
            <a
              href={maps}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.archMaps}
              style={fonts.heading}
              tabIndex={active ? undefined : -1}
              aria-label={`${copy.openInMaps}: ${venue.length > 0 ? venue : name}`}
            >
              {copy.openInMaps}
            </a>
          ) : null}
        </div>
      </div>

      {spilled ? (
        <div className={styles.archMore}>
          {note.length > 0 ? (
            <p className={styles.archNote} style={fonts.body}>
              {note}
            </p>
          ) : null}
          {address.length > 0 ? (
            <p className={styles.archAddress} style={fonts.body}>
              {address}
            </p>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

/**
 * Every function, earliest first (the card's own `timelineEntries`, the main
 * event among them), as a corridor of glowing arches: one arch a function,
 * in a row the guest swipes sideways, each settling in the middle
 * (scroll-snap), with Previous and Next under it and "2 of 3". The arch in
 * the middle is full size and lit; its neighbours, peeking in at the sides,
 * a little smaller and dimmer.
 *
 * ONE FUNCTION (a card with only its main event, or an extra invite link
 * that shows one function, which the server sends as that function alone,
 * its note the card's own: lib/inviteLinks.ts): a single arch in the middle,
 * nothing to swipe and no buttons. Its name is left off where the host never
 * named it.
 *
 * A function's own "Open in Maps" follows Shahi Darwaza's rule
 * (ownVenueMaps): none on the main event, whose button is the venue
 * section's, and none where a function is held at the main venue.
 *
 * The fairy lights twinkle (opacity only) on the middle arch while the row
 * is on screen in a tab being looked at, and never under reduced motion. One
 * of the two sections with roses at a corner.
 *
 * Left out when there is no function with a date to place.
 */
export default function ChandniMahalArches({
  draft,
  language,
  fonts,
}: {
  draft: EventDraft;
  language: CardLanguage;
  fonts: ChandniFonts;
}): ReactElement | null {
  const { ref, entered } = useEnter<HTMLElement>();
  const shown = useShown<HTMLDivElement>();
  const later = useLater();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const rowRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<number>(0);
  const copy = chandniCopy(language);

  const entries = archEntries(draft, language);
  const count = entries.length;
  const single = count === 1;

  /* The arch in the middle: whichever is most in view, watched by one observer on the row. */
  useEffect(() => {
    const row = rowRef.current;

    if (row === null || count < 2 || typeof IntersectionObserver === "undefined") {
      return;
    }

    const seen = new Map<number, number>();
    const observer = new IntersectionObserver(
      (records) => {
        for (const record of records) {
          seen.set(Number((record.target as HTMLElement).dataset.arch), record.intersectionRatio);
        }

        let best = -1;
        let most = 0.55;
        for (const [index, ratio] of seen) {
          if (ratio > most) {
            most = ratio;
            best = index;
          }
        }

        if (best !== -1) {
          setActive(best);
        }
      },
      { root: row, threshold: [0.55, 0.75, 0.95] },
    );

    for (const item of Array.from(row.querySelectorAll<HTMLElement>("[data-arch]"))) {
      observer.observe(item);
    }

    return () => observer.disconnect();
  }, [count]);

  if (count === 0) {
    return null;
  }

  /** Brings an arch to the middle of the row. Its place is read once, on the tap. */
  const goTo = (index: number): void => {
    const row = rowRef.current;
    const item = row?.querySelector<HTMLElement>(`[data-arch="${index}"]`) ?? null;

    if (row === null || item === null) {
      return;
    }

    setActive(index);
    row.scrollTo({
      left: item.offsetLeft - (row.clientWidth - item.offsetWidth) / 2,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  };

  const heading = cardCopy(language).timeline.heading;

  return (
    <section ref={ref} className={`${styles.section} ${styles.archSection} ${entered ? styles.revealIn : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={later ? ART.roses : undefined}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        draggable={false}
        className={`${styles.corner} ${styles.cornerBottomLeft}`}
      />

      <h2 className={`${styles.reveal} ${styles.heading}`} style={fonts.heading}>
        {heading}
      </h2>

      <div ref={shown.ref} className={`${styles.reveal} w-full`} style={{ transitionDelay: "120ms" }}>
        <div
          ref={rowRef}
          className={`${styles.archRow} ${single ? styles.archRowSingle : ""}`}
          role={single ? undefined : "region"}
          aria-label={single ? undefined : heading}
          tabIndex={single ? undefined : 0}
        >
          {entries.map((entry, index) => (
            <Arch
              key={entry.id}
              entry={entry}
              name={single && entry.id === "primary" && draft.eventTitle.trim().length === 0 ? "" : entry.label.trim()}
              note={noteOf(entry, draft)}
              maps={ownVenueMaps(entry, draft)}
              index={index}
              count={count}
              active={single || index === active}
              twinkle={shown.shown && !reducedMotion && (single || index === active)}
              later={later}
              language={language}
              fonts={fonts}
            />
          ))}
        </div>
      </div>

      {single ? null : (
        <div className={`${styles.reveal} ${styles.archNav}`} style={{ transitionDelay: "220ms" }}>
          <button
            type="button"
            className={styles.ghost}
            style={fonts.heading}
            disabled={active === 0}
            onClick={() => goTo(active - 1)}
          >
            {copy.previous}
          </button>
          <span className={styles.archCount} style={fonts.body} aria-live="polite">
            {copy.ofCount(active + 1, count)}
          </span>
          <button
            type="button"
            className={styles.ghost}
            style={fonts.heading}
            disabled={active === count - 1}
            onClick={() => goTo(active + 1)}
          >
            {copy.next}
          </button>
        </div>
      )}
    </section>
  );
}
