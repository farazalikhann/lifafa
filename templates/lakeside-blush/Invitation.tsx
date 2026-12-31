"use client";

import type { ReactElement } from "react";
import { cardStoryPhotos } from "@/lib/cardStoryPhotos";
import { RINGS } from "@/templates/lakeside-blush/art";
import styles from "@/templates/lakeside-blush/blush.module.css";
import Corner from "@/templates/lakeside-blush/Corner";
import { blushCopy, type BlushFonts } from "@/templates/lakeside-blush/shared";
import { useEnter } from "@/templates/lakeside-blush/useEnter";
import type { CardConfig, CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";

/**
 * The invitation itself, pressed into a sheet of ivory paper with lilies and
 * roses at its foot: the families, and the host's own words or the card's.
 *
 * Under it, for a card that has one, a picture the family gave
 * (config.storyPhotos, set per card by Lifafa), in an arch of the same gold.
 */
export default function LakesideBlushInvitation({
  draft,
  config,
  language,
  fonts,
  showMessage,
}: {
  draft: EventDraft;
  config: CardConfig;
  language: CardLanguage;
  fonts: BlushFonts;
  showMessage: boolean;
}): ReactElement {
  const { ref, entered } = useEnter<HTMLElement>();
  const picture = useEnter<HTMLDivElement>();
  const copy = blushCopy(language);
  const message = showMessage ? draft.message.trim() : "";
  const given = cardStoryPhotos(config).find((photo) => photo.place === null) ?? null;

  return (
    <>
      <section ref={ref} className={`${styles.invitation} ${styles.reveal} ${entered ? styles.revealIn : ""}`}>
        <div className={styles.pressed}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={RINGS} alt="" width={600} height={481} loading="lazy" decoding="async" draggable={false} className={styles.pressedRings} />
          <p className={styles.families} style={fonts.script}>
            {copy.families}
          </p>
          <span aria-hidden="true" className={styles.hairline} />
          <p className={styles.request} style={fonts.body}>
            {message.length > 0 ? message : copy.request}
          </p>
        </div>
        <Corner at="bottomLeft" className={styles.pressedCorner} />
        <Corner at="bottomRight" className={styles.pressedCorner} />
      </section>

      {given !== null ? (
        <div
          ref={picture.ref}
          className={`${styles.given} ${styles.reveal} ${picture.entered ? styles.revealIn : ""}`}
        >
          <div className={styles.givenArch}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={given.src}
              alt={given.alt}
              loading="lazy"
              decoding="async"
              draggable={false}
              className={styles.givenPicture}
              style={{ objectPosition: given.position }}
            />
          </div>
        </div>
      ) : null}
    </>
  );
}
