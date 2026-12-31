"use client";

import type { ReactElement } from "react";
import { useShowPlaceholders } from "@/components/card/placeholders";
import { useCardStill } from "@/hooks/useCardStill";
import { placeholderOpacity, resolveCoverNames } from "@/lib/cardFormat";
import { SCENE } from "@/templates/lakeside-blush/art";
import styles from "@/templates/lakeside-blush/blush.module.css";
import { blushCopy, nameSize, scriptLeading, titleShown, type BlushFonts } from "@/templates/lakeside-blush/shared";
import Sprig from "@/templates/lakeside-blush/Sprig";
import { useEnter } from "@/templates/lakeside-blush/useEnter";
import type { CardConfig, CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";

/**
 * The first screen: the couple on a carved terrace, looking out over a lake
 * and a palace, and in the clear sky above them who is inviting to what.
 *
 * THE SCENE IS WHERE THE COVER LEAVES IT (`.scene` in blush.module.css), and
 * its foot melts into the card's paper.
 */
export default function LakesideBlushHero({
  draft,
  config,
  language,
  fonts,
}: {
  draft: EventDraft;
  config: CardConfig;
  language: CardLanguage;
  fonts: BlushFonts;
}): ReactElement {
  const showPlaceholders = useShowPlaceholders();
  const still = useCardStill();
  const { ref, entered } = useEnter<HTMLElement>();
  const copy = blushCopy(language);
  const names = resolveCoverNames(draft, config.occasionId, language);
  const title = titleShown(draft, config.occasionId);
  const leading = scriptLeading(language);

  return (
    <section ref={ref} className={`${styles.hero} ${entered ? styles.heroIn : ""}`} data-first-screen="">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={SCENE} alt="" width={1080} height={2100} decoding="async" draggable={false} className={styles.scene} />

      <div className={styles.heroWords}>
        <p className={`${styles.heroWord} ${styles.invited}`} style={fonts.script}>
          {copy.invited}
        </p>
        <p className={`${styles.heroWord} ${styles.toThe}`} style={fonts.body}>
          {copy.toThe(config.occasionId)}
        </p>
        {names.kind === "pair" ? (
          <h1 className={`${styles.heroWord} ${styles.names}`} style={{ ...fonts.names, lineHeight: leading }}>
            <span style={{ fontSize: nameSize(names.first) }}>{names.first}</span>{" "}
            <span className={styles.and}>{language === "hi" ? "और" : "&"}</span>{" "}
            <span style={{ fontSize: nameSize(names.second) }}>{names.second}</span>
          </h1>
        ) : names.isPlaceholder && !showPlaceholders ? null : (
          <h1
            className={`${styles.heroWord} ${styles.names}`}
            style={{ ...fonts.names, lineHeight: leading, opacity: placeholderOpacity(names.isPlaceholder, "primary") }}
          >
            <span style={{ fontSize: nameSize(names.text) }}>{names.text}</span>
          </h1>
        )}
        {title.length > 0 ? (
          <p className={`${styles.heroWord} ${styles.heroTitle}`} style={fonts.label}>
            {title}
          </p>
        ) : (
          <div className={`${styles.heroWord} ${styles.heroSprig}`}>
            <Sprig eager />
          </div>
        )}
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
