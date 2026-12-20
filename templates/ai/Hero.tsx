"use client";

import type { ReactElement } from "react";
import { useShowPlaceholders } from "@/components/card/placeholders";
import { calendarPageText } from "@/lib/cardFormat";
import { venueCity } from "@/lib/shareMessage";
import styles from "@/templates/ai/ai.module.css";
import type { AiDesign } from "@/templates/ai/designs";
import AiFrame from "@/templates/ai/Frame";
import AiNames from "@/templates/ai/Names";
import { aiNames, type AiFonts } from "@/templates/ai/shared";
import { useEnter } from "@/templates/ai/useEnter";
import type { CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";
import type { OccasionId } from "@/types/occasion";

/**
 * The first screen: the design's art, and in its clear middle the names, the
 * date and the city, each from the event's own fields. Nothing else is on it.
 */
export default function AiHero({
  design,
  draft,
  occasionId,
  language,
  fonts,
  height,
}: {
  design: AiDesign;
  draft: EventDraft;
  occasionId: OccasionId;
  language: CardLanguage;
  fonts: AiFonts;
  height: string;
}): ReactElement {
  const { ref, entered } = useEnter<HTMLElement>();
  const names = aiNames(draft, occasionId, language, useShowPlaceholders());
  const date = calendarPageText(draft.eventDate, "", language);
  const city = venueCity(draft.venueAddress);

  return (
    <section ref={ref} className={styles.hero} style={{ height }} data-first-screen="">
      <AiFrame design={design} height={height}>
        <div className={`${styles.words} ${styles.arrive} ${entered ? styles.arrived : ""}`}>
          {names !== null ? <AiNames names={names} language={language} fonts={fonts} fullRem={3.1} /> : null}
          {names !== null && (date !== null || city !== null) ? <span aria-hidden="true" className={styles.rule} /> : null}
          {date !== null ? (
            <p className={styles.heroDate} style={fonts.heading}>
              {`${date.day} ${date.month} ${date.year}`}
            </p>
          ) : null}
          {city !== null ? (
            <p className={styles.heroCity} style={fonts.body}>
              {city}
            </p>
          ) : null}
        </div>
      </AiFrame>
    </section>
  );
}
