"use client";

import type { ReactElement } from "react";
import { useShowPlaceholders } from "@/components/card/placeholders";
import { useCardStill } from "@/hooks/useCardStill";
import { placeholderOpacity, resolveCoverNames } from "@/lib/cardFormat";
import { RING } from "@/templates/ivory-ring/art";
import styles from "@/templates/ivory-ring/ring.module.css";
import { nameSize, ringCopy, scriptLeading, titleOf, type RingFonts } from "@/templates/ivory-ring/shared";
import { useEnter } from "@/templates/ivory-ring/useEnter";
import type { CardConfig, CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";

/**
 * The first screen: a gold ring hung with jasmine and ivory roses, the
 * couple's names inside it, and under it what the day is and the host's note.
 *
 * THE RING HANGS WHERE THE COVER LEAVES IT. The cover's ring grows to this
 * very place (`--ir-top` and `--ir-plate` in ring.module.css, which both
 * read), so as the cover goes the ring stays and the words come in round it.
 */
export default function IvoryRingHero({
  draft,
  config,
  language,
  fonts,
  showMessage,
}: {
  draft: EventDraft;
  config: CardConfig;
  language: CardLanguage;
  fonts: RingFonts;
  showMessage: boolean;
}): ReactElement {
  const showPlaceholders = useShowPlaceholders();
  const still = useCardStill();
  const { ref, entered } = useEnter<HTMLElement>();
  const copy = ringCopy(language);
  const names = resolveCoverNames(draft, config.occasionId, language);
  const title = titleOf(draft);
  const message = showMessage ? draft.message.trim() : "";
  const leading = scriptLeading(language);

  return (
    <section ref={ref} className={`${styles.hero} ${entered ? styles.heroIn : ""}`} data-first-screen="">
      <div className={styles.plate}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={RING} alt="" width={1080} height={1080} decoding="async" draggable={false} className={styles.ringPicture} />

        <div className={styles.inRing}>
          <p className={`${styles.heroWord} ${styles.invited}`} style={fonts.label}>
            {copy.invited}
          </p>
          <p className={`${styles.heroWord} ${styles.toThe}`} style={fonts.italic}>
            {copy.toThe(config.occasionId)}
          </p>
          {names.kind === "pair" ? (
            <h1 className={`${styles.heroWord} ${styles.names}`} style={{ ...fonts.names, lineHeight: leading }}>
              <span style={{ fontSize: nameSize(names.first, 3.35) }}>{names.first}</span>{" "}
              <span className={styles.and}>{language === "hi" ? "और" : "&"}</span>{" "}
              <span style={{ fontSize: nameSize(names.second, 3.35) }}>{names.second}</span>
            </h1>
          ) : names.isPlaceholder && !showPlaceholders ? null : (
            <h1
              className={`${styles.heroWord} ${styles.names}`}
              style={{ ...fonts.names, lineHeight: leading, opacity: placeholderOpacity(names.isPlaceholder, "primary") }}
            >
              <span style={{ fontSize: nameSize(names.text, 3.1) }}>{names.text}</span>
            </h1>
          )}
        </div>
      </div>

      <div className={styles.heroFoot}>
        {title.length > 0 ? (
          <p className={`${styles.heroWord} ${styles.heroTitle}`} style={fonts.heading}>
            {title}
          </p>
        ) : null}
        <p className={`${styles.heroWord} ${styles.families}`} style={fonts.label}>
          {copy.families}
        </p>
        <p className={`${styles.heroWord} ${styles.request}`} style={fonts.italic}>
          {message.length > 0 ? message : copy.request}
        </p>
      </div>

      {still ? null : (
        <div aria-hidden="true" className={`${styles.heroWord} ${styles.scrollCue}`} style={fonts.label}>
          <span>{copy.scroll}</span>
          <span className={styles.scrollLine} />
        </div>
      )}
    </section>
  );
}
