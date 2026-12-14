"use client";

import type { ReactElement } from "react";
import { ART } from "@/templates/chandni-mahal/art";
import styles from "@/templates/chandni-mahal/chandni.module.css";
import { chandniCopy, type ChandniFonts } from "@/templates/chandni-mahal/shared";
import { useEnter } from "@/templates/chandni-mahal/useEnter";
import { useLater } from "@/templates/chandni-mahal/useLater";
import type { CardLanguage } from "@/types/card";
import type { CustomSection } from "@/types/customSection";

/**
 * The dress code, in a small gold-bordered panel on the night with a spray
 * of roses over its top right corner.
 *
 * THERE IS NO DRESS CODE FIELD on an event. A host who wants one writes a
 * section of their own under a heading about what to wear ("Dress code",
 * "Attire", "पहनावा"); this card draws that section here, after the
 * functions, and nowhere else (dressCodeOf in sections.ts, Mulmul's rule).
 * A card without one has no panel.
 */
export default function ChandniMahalDressCode({
  section,
  language,
  fonts,
}: {
  section: CustomSection;
  language: CardLanguage;
  fonts: ChandniFonts;
}): ReactElement {
  const { ref, entered } = useEnter<HTMLElement>();
  const later = useLater();
  const heading = section.heading.trim();

  return (
    <section ref={ref} className={`${styles.section} ${entered ? styles.revealIn : ""}`}>
      <div className={`${styles.reveal} ${styles.dress}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={later ? ART.roses : undefined}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          draggable={false}
          className={styles.dressRoses}
        />
        <h2 className={styles.dressHeading} style={fonts.heading}>
          {heading.length > 0 ? heading : chandniCopy(language).dressCode}
        </h2>
        <p className={styles.dressText} style={fonts.body}>
          {section.body.trim()}
        </p>
      </div>
    </section>
  );
}
