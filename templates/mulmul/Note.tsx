"use client";

import { useEffect, useState, type CSSProperties, type ReactElement } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { ART } from "@/templates/mulmul/art";
import styles from "@/templates/mulmul/mulmul.module.css";
import { namedCouple } from "@/templates/mulmul/sections";
import { mulmulCopy, scriptLeading, type MulmulFonts } from "@/templates/mulmul/shared";
import { useEnter } from "@/templates/mulmul/useEnter";
import type { CardConfig, CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";

/** How long the folded rumaal waits on screen before it opens, so the fold is seen. */
const OPEN_AFTER_MS = 350;

/** A longer note is set a little smaller, so it stays in the plain middle of the rumaal. */
function fitOf(message: string): number {
  const length = Array.from(message).length;

  if (length > 420) {
    return 0.7;
  }

  if (length > 300) {
    return 0.78;
  }

  if (length > 200) {
    return 0.88;
  }

  return 1;
}

/**
 * The host's note, on an embroidered rumaal.
 *
 * FOLDED IN A TRIANGLE until it comes on screen: the handkerchief is one
 * picture drawn twice, cut on its diagonal, and its upper right half is
 * turned half a turn about that diagonal so it lies over the lower left. As
 * it comes on screen the two halves open in 3D (the fold back over, the flat
 * half settling from a slight tilt, about 0.8s) and the note fades in on
 * the plain middle, with "With love," and the couple's names in script.
 *
 * Under reduced motion it is laid open and the note fades in.
 *
 * Left out when the host has written no note.
 */
export default function MulmulNote({
  draft,
  config,
  language,
  fonts,
}: {
  draft: EventDraft;
  config: CardConfig;
  language: CardLanguage;
  fonts: MulmulFonts;
}): ReactElement | null {
  const { ref, entered } = useEnter<HTMLElement>();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [opened, setOpened] = useState<boolean>(false);
  const message = draft.message.trim();
  const names = namedCouple(draft, config, language);
  const copy = mulmulCopy(language);

  useEffect(() => {
    if (!entered || opened) {
      return;
    }

    if (reducedMotion) {
      setOpened(true);
      return;
    }

    const timer = window.setTimeout(() => setOpened(true), OPEN_AFTER_MS);

    return () => window.clearTimeout(timer);
  }, [entered, opened, reducedMotion]);

  if (message.length === 0) {
    return null;
  }

  return (
    <section ref={ref} className={`${styles.section} ${entered ? styles.revealIn : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={ART.corner}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        draggable={false}
        className={`${styles.corner} ${styles.cornerTopRight}`}
      />

      <div className={`${styles.reveal} ${styles.rumaal} ${opened ? styles.rumaalOpen : ""}`}>
        <div aria-hidden="true" className={`${styles.rumaalHalf} ${styles.rumaalBase}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ART.rumaal} alt="" loading="lazy" decoding="async" draggable={false} />
        </div>
        <div aria-hidden="true" className={`${styles.rumaalHalf} ${styles.rumaalFold}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ART.rumaal} alt="" loading="lazy" decoding="async" draggable={false} />
        </div>

        <div className={styles.rumaalWords}>
          <p
            className={styles.rumaalMessage}
            style={
              {
                ...fonts.body,
                "--mm-fit": String(fitOf(message)),
              } as CSSProperties
            }
          >
            {message}
          </p>
          {names !== null ? (
            <div className="flex flex-col items-center">
              <p className={styles.rumaalLove} style={fonts.body}>
                {copy.withLove}
              </p>
              <p className={styles.rumaalNames} style={{ ...fonts.names, lineHeight: scriptLeading(language) }}>
                {names.kind === "pair" ? `${names.first} & ${names.second}` : names.text}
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
 * parents, as the host wrote them. Left out when neither is written.
 */
export function MulmulFamilies({
  lines,
  language,
  fonts,
}: {
  lines: readonly string[];
  language: CardLanguage;
  fonts: MulmulFonts;
}): ReactElement | null {
  const { ref, entered } = useEnter<HTMLElement>();

  if (lines.length === 0) {
    return null;
  }

  return (
    <section ref={ref} className={`${styles.section} ${entered ? styles.revealIn : ""}`}>
      <h2 className={`${styles.reveal} ${styles.heading}`} style={fonts.heading}>
        {mulmulCopy(language).families}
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
