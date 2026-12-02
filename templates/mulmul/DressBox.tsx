"use client";

import { useState, type ReactElement } from "react";
import { ART } from "@/templates/mulmul/art";
import styles from "@/templates/mulmul/mulmul.module.css";
import { mulmulCopy, type MulmulFonts } from "@/templates/mulmul/shared";
import { useEnter } from "@/templates/mulmul/useEnter";
import type { CardLanguage } from "@/types/card";
import type { CustomSection } from "@/types/customSection";

/**
 * The dress code, in a blush chikankari box.
 *
 * THERE IS NO DRESS CODE FIELD on an event. A host who wants one writes a
 * section of their own under a heading about what to wear ("Dress code",
 * "Attire", "पहनावा"); this card draws that section here, as the box, and
 * nowhere else (see dressCodeOf in sections.ts). Any other card has no box.
 *
 * Closed until the guest taps it, or "Open the box": the closed box
 * crossfades to the open one (the same frame, so the lid lifts in place)
 * with a tiny lift, and the host's words appear under it. Under reduced
 * motion it only crossfades.
 */
export default function MulmulDressBox({
  section,
  language,
  fonts,
}: {
  section: CustomSection;
  language: CardLanguage;
  fonts: MulmulFonts;
}): ReactElement {
  const { ref, entered } = useEnter<HTMLElement>();
  const [opened, setOpened] = useState<boolean>(false);
  const copy = mulmulCopy(language);
  const heading = section.heading.trim();

  return (
    <section ref={ref} className={`${styles.section} ${entered ? styles.revealIn : ""}`}>
      <h2 className={`${styles.reveal} ${styles.heading}`} style={fonts.heading}>
        {heading.length > 0 ? heading : copy.dressCode}
      </h2>

      <div
        className={`${styles.reveal} ${styles.box} ${opened ? styles.boxIsOpen : ""}`}
        style={{ transitionDelay: opened ? "0ms" : "120ms" }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={ART.boxClosed}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          draggable={false}
          className={styles.boxClosedPicture}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={ART.boxOpen}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          draggable={false}
          className={styles.boxOpenPicture}
        />
        {opened ? null : (
          <button
            type="button"
            className={styles.boxTap}
            aria-label={copy.openBox}
            aria-expanded={false}
            onClick={() => setOpened(true)}
          />
        )}
      </div>

      {opened ? (
        <p className={`${styles.dressText} ${styles.fanDetailIn}`} style={fonts.body}>
          {section.body.trim()}
        </p>
      ) : (
        <button
          type="button"
          className={`${styles.reveal} ${styles.ghost}`}
          style={{ ...fonts.heading, transitionDelay: "220ms" }}
          onClick={() => setOpened(true)}
        >
          {copy.openBox}
        </button>
      )}
    </section>
  );
}
