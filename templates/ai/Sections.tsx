"use client";

import { useEffect, useState, type ReactElement, type ReactNode } from "react";
import AddToCalendar from "@/components/card/AddToCalendar";
import { measure, type Countdown } from "@/components/card/sections/CountdownSection";
import type { CalendarInvite } from "@/lib/calendar";
import {
  calendarPageText,
  directionsUrl,
  eventInstant,
  formatWhen,
  readableAddress,
} from "@/lib/cardFormat";
import { cardCopy } from "@/lib/cardLanguage";
import { familyBlocks, timelineEntries } from "@/lib/cardSections";
import { contactsOf, telHref } from "@/lib/contacts";
import type { Theme } from "@/lib/themes";
import styles from "@/templates/ai/ai.module.css";
import { aiCopy, type AiFonts } from "@/templates/ai/shared";
import { useEnter } from "@/templates/ai/useEnter";
import type { CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";
import type { OccasionId } from "@/types/occasion";

/*
  The AI card's sections, under the first screen: each one short, drawn from
  the event's own fields in the design's own colours. Plain on purpose: no
  pictures and nothing that keeps moving. Which are drawn, and in what order,
  is Card.tsx's.
*/

interface SectionProps {
  draft: EventDraft;
  language: CardLanguage;
  fonts: AiFonts;
}

/** A section: its small heading over what it says, faded up the first time it is seen. */
function Section({
  heading,
  fonts,
  children,
}: {
  heading: string;
  fonts: AiFonts;
  children?: ReactNode;
}): ReactElement {
  const { ref, entered } = useEnter<HTMLElement>();

  return (
    <section ref={ref} className={`${styles.section} ${styles.arrive} ${entered ? styles.arrived : ""}`}>
      <h2 className={styles.heading} style={fonts.heading}>
        {heading}
      </h2>
      {children}
    </section>
  );
}

/** The host's note, and each side's parents and city where they were given. */
export function AiFamilies({
  draft,
  language,
  fonts,
  showFamily,
  showMessage,
}: SectionProps & { showFamily: boolean; showMessage: boolean }): ReactElement {
  const message = showMessage ? draft.message.trim() : "";
  const sides = showFamily ? familyBlocks(draft) : [];

  return (
    <Section heading={aiCopy(language).families} fonts={fonts}>
      {message.length > 0 ? (
        <p className={styles.message} style={fonts.body}>
          {message}
        </p>
      ) : null}
      {sides.map((side) => (
        <div key={side.key} className={styles.side}>
          {side.name !== null ? (
            <h3 className={styles.sideName} style={fonts.heading}>
              {side.name}
            </h3>
          ) : null}
          {side.parents !== null ? (
            <p className={styles.line} style={fonts.body}>
              {side.parents}
            </p>
          ) : null}
          {side.city !== null ? (
            <p className={styles.line} style={fonts.body}>
              {side.city}
            </p>
          ) : null}
        </div>
      ))}
    </Section>
  );
}

/** The date as a calendar page, the hour, and the card's own "Add to calendar". */
export function AiSaveTheDate({
  draft,
  language,
  fonts,
  occasionId,
  invite,
  theme,
}: SectionProps & { occasionId: OccasionId; invite: CalendarInvite; theme: Theme }): ReactElement | null {
  const date = calendarPageText(draft.eventDate, draft.eventTime, language);

  if (date === null) {
    return null;
  }

  return (
    <Section heading={aiCopy(language).saveTheDate} fonts={fonts}>
      <p className={styles.weekday} style={fonts.body}>
        {date.weekday}
      </p>
      <p className={styles.page} style={fonts.heading}>
        <span className={styles.pageSide}>{date.month}</span>{" "}
        <span className={styles.pageDay}>{date.day}</span>{" "}
        <span className={styles.pageSide}>{date.year}</span>
      </p>
      {date.time !== null ? (
        <p className={styles.line} style={fonts.body}>
          {date.time}
        </p>
      ) : null}
      <div className={styles.calendar} style={fonts.body}>
        <AddToCalendar draft={draft} occasionId={occasionId} invite={invite} theme={theme} language={language} />
      </div>
    </Section>
  );
}

/**
 * The countdown, in four plain tiles. Counted by the card's own `measure`,
 * once a second and only while the tab is in front. Before the first count,
 * which is only ever in the browser, each figure is a dash, so the server's
 * page and the first paint agree.
 */
export function AiCountdown({ draft, language, fonts }: SectionProps): ReactElement | null {
  const [now, setNow] = useState<Countdown | null>(null);
  const targetMs = eventInstant(draft.eventDate, draft.eventTime)?.getTime() ?? null;

  useEffect(() => {
    if (targetMs === null) {
      return;
    }

    const tick = (): void => {
      if (document.visibilityState === "visible") {
        setNow(measure(new Date(targetMs), new Date()));
      }
    };

    tick();
    const timer = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [targetMs]);

  if (targetMs === null) {
    return null;
  }

  const copy = cardCopy(language).countdown;

  if (now !== null && now.kind !== "counting") {
    return <Section heading={now.kind === "begun" ? copy.begun : copy.passed} fonts={fonts} />;
  }

  const units: readonly (readonly [string, string, number | undefined])[] = [
    ["days", copy.short.days, now?.days],
    ["hours", copy.short.hours, now?.hours],
    ["minutes", copy.short.minutes, now?.minutes],
    ["seconds", copy.short.seconds, now?.seconds],
  ];

  return (
    <Section heading={copy.heading} fonts={fonts}>
      <div className={styles.tiles} role="timer" aria-live="off">
        {units.map(([key, unit, value]) => (
          <div key={key} className={styles.tile}>
            <span className={styles.figure} style={fonts.heading}>
              {value === undefined ? "--" : String(value).padStart(2, "0")}
            </span>
            <span className={styles.unit} style={fonts.body}>
              {unit}
            </span>
          </div>
        ))}
      </div>
    </Section>
  );
}

/** Every function, earliest first, one under the other. One held away from the main venue has its own way there. */
export function AiFunctions({ draft, language, fonts }: SectionProps): ReactElement {
  return (
    <Section heading={aiCopy(language).celebrations} fonts={fonts}>
      <ul className={styles.functions}>
        {timelineEntries(draft, language)
          .filter((entry) => entry.label.trim().length > 0)
          .map((entry) => {
            const when = formatWhen(entry.date, entry.time, language);
            const elsewhere =
              entry.venueName.trim() !== draft.venueName.trim() ||
              entry.venueAddress.trim() !== draft.venueAddress.trim();
            const maps = elsewhere ? directionsUrl(entry.venueName, entry.venueAddress, entry.mapsLink) : null;
            const lines = [when, entry.venueName, entry.note].filter(
              (line): line is string => typeof line === "string" && line.trim().length > 0,
            );

            return (
              <li key={entry.id} className={styles.function}>
                <h3 className={styles.functionName} style={fonts.heading}>
                  {entry.label}
                </h3>
                {lines.map((line, index) => (
                  <p key={index} className={styles.line} style={fonts.body}>
                    {line}
                  </p>
                ))}
                {maps !== null ? (
                  <a href={maps} target="_blank" rel="noopener noreferrer" className={styles.link} style={fonts.body}>
                    {cardCopy(language).timeline.directions}
                    <span className="sr-only">: {entry.label}</span>
                  </a>
                ) : null}
              </li>
            );
          })}
      </ul>
    </Section>
  );
}

/** The venue, its address, and one button to the map (directionsUrl: the host's own Maps link first, then the words). */
export function AiVenue({ draft, language, fonts }: SectionProps): ReactElement {
  const copy = aiCopy(language);
  const name = draft.venueName.trim();
  const address = readableAddress(draft.venueAddress).trim();
  const maps = directionsUrl(draft.venueName, draft.venueAddress, draft.venueMapsLink);

  return (
    <Section heading={copy.venue} fonts={fonts}>
      {name.length > 0 ? (
        <h3 className={styles.venueName} style={fonts.heading}>
          {name}
        </h3>
      ) : null}
      {address.length > 0 ? (
        <p className={styles.line} style={fonts.body}>
          {address}
        </p>
      ) : null}
      {maps !== null ? (
        <a href={maps} target="_blank" rel="noopener noreferrer" className={styles.button} style={fonts.body}>
          {copy.openMap}
        </a>
      ) : null}
    </Section>
  );
}

/** Who to ring with a question: each name over a number that dials. */
export function AiContacts({ draft, language, fonts }: SectionProps): ReactElement {
  const copy = cardCopy(language).contact;

  return (
    <Section heading={copy.heading} fonts={fonts}>
      <ul className={styles.contacts}>
        {contactsOf(draft).map((contact) => {
          const label = contact.label.trim();

          return (
            <li key={contact.id}>
              {label.length > 0 ? (
                <p className={styles.line} style={fonts.body}>
                  {label}
                </p>
              ) : null}
              <a
                href={telHref(contact.phone) ?? undefined}
                aria-label={[copy.call, label, contact.phone].filter((part) => part.length > 0).join(" ")}
                className={styles.phone}
                style={fonts.body}
              >
                {contact.phone}
              </a>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
