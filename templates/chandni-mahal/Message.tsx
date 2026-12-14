"use client";

import type { CSSProperties, ReactElement } from "react";
import { ART, JHAROKHA } from "@/templates/chandni-mahal/art";
import styles from "@/templates/chandni-mahal/chandni.module.css";
import { namedCouple } from "@/templates/chandni-mahal/sections";
import { chandniCopy, scriptLeading, type ChandniFonts } from "@/templates/chandni-mahal/shared";
import { useEnter } from "@/templates/chandni-mahal/useEnter";
import { useFit } from "@/templates/chandni-mahal/useFit";
import { useLater } from "@/templates/chandni-mahal/useLater";
import type { CardConfig, CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";

/**
 * The hosts' note, written in a carved jharokha.
 *
 * The balcony is the whole width of the card, and its plain cream panel
 * (JHAROKHA.panel) holds the note, then "With love," and the couple's names
 * in script, in plum ink. Every size is a share of the picture's width, so
 * the words sit the same way on any phone, and a longer note is set smaller
 * until it fits the panel (useFit): it never runs out of it, at 360px or
 * anywhere. The words fade up once as the balcony comes on screen.
 *
 * Left out when the host has written no note.
 */
export default function ChandniMahalMessage({
  draft,
  config,
  language,
  fonts,
}: {
  draft: EventDraft;
  config: CardConfig;
  language: CardLanguage;
  fonts: ChandniFonts;
}): ReactElement | null {
  const { ref, entered } = useEnter<HTMLElement>();
  const later = useLater();
  const message = draft.message.trim();
  const names = namedCouple(draft, config, language);
  const signature = names === null ? "" : names.kind === "pair" ? `${names.first} & ${names.second}` : names.text;
  const fitRef = useFit<HTMLDivElement>(`${message}|${signature}|${language}`);
  const copy = chandniCopy(language);

  if (message.length === 0) {
    return null;
  }

  const { panel } = JHAROKHA;

  return (
    <section ref={ref} className={`${styles.band} ${entered ? styles.revealIn : ""}`}>
      <div className={`${styles.reveal} ${styles.jharokha}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={later ? ART.jharokha : undefined}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          draggable={false}
          className={styles.bandPicture}
        />

        <div
          ref={fitRef}
          className={styles.jharokhaWords}
          style={
            {
              left: `${panel.left * 100}%`,
              width: `${(panel.right - panel.left) * 100}%`,
              top: `${panel.top * 100}%`,
              height: `${(panel.bottom - panel.top) * 100}%`,
            } as CSSProperties
          }
        >
          <p className={styles.jharokhaMessage} style={fonts.body}>
            {message}
          </p>
          {names !== null ? (
            <div className="flex flex-col items-center">
              <p className={styles.jharokhaLove} style={fonts.body}>
                {copy.withLove}
              </p>
              <p className={styles.jharokhaNames} style={{ ...fonts.names, lineHeight: scriptLeading(language) }}>
                {signature}
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/**
 * The two families, under the note: "With the blessings of" and each side's
 * parents, as the host wrote them, on the night. Left out when neither is
 * written.
 */
export function ChandniMahalFamilies({
  lines,
  language,
  fonts,
}: {
  lines: readonly string[];
  language: CardLanguage;
  fonts: ChandniFonts;
}): ReactElement | null {
  const { ref, entered } = useEnter<HTMLElement>();

  if (lines.length === 0) {
    return null;
  }

  return (
    <section ref={ref} className={`${styles.section} ${entered ? styles.revealIn : ""}`}>
      <h2 className={`${styles.reveal} ${styles.heading}`} style={fonts.heading}>
        {chandniCopy(language).families}
      </h2>
      <div className={`${styles.reveal} flex flex-col items-center gap-1`} style={{ transitionDelay: "120ms" }}>
        {lines.map((line, index) => (
          <div key={index} className="flex flex-col items-center">
            {index === 1 ? (
              <span className={`${styles.familyAnd} my-1`} style={fonts.heading}>
                &amp;
              </span>
            ) : null}
            <p data-family-parents={index === 0 ? "one" : "two"} className={styles.familyLine} style={fonts.heading}>
              {line}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
