"use client";

import type { CSSProperties, ReactElement } from "react";
import { resolveCoverNames } from "@/lib/cardFormat";
import { cardLanguage } from "@/lib/cardLanguage";
import { COVER_LID, COVER_SCENE, RING } from "@/templates/ivory-ring/art";
import styles from "@/templates/ivory-ring/ring.module.css";
import { nameSize, ringCopy, ringFonts, scriptLeading, titleOf } from "@/templates/ivory-ring/shared";
import type { TemplateCoverProps } from "@/templates/types";

/**
 * Ivory Ring's opening: a round velvet ring box on ivory silk. One tap, the
 * lid lifts off, light comes up out of the box, and the ring rises in it and
 * grows until it hangs on the card's first screen, where the names are inside
 * it (Hero.tsx). The times are in coverTiming.ts.
 *
 * THREE PICTURES. The silk with the box already open, the lid cut out and
 * lying on it, and the card's own ring picture, seen through a soft round
 * mask so that it comes up as a pool of light. All three are placed by the
 * same numbers at every size (`.scene` and `.pool` in ring.module.css), and
 * only transform and opacity move.
 *
 * The date is not on it: the guest slides a ring to find it (DateReveal.tsx).
 *
 * Under reduced motion the shell keeps the box closed and crossfades to the
 * card, and nothing here moves.
 */
export default function IvoryRingCover({
  phase,
  reducedMotion,
  title,
  prompt,
  draft,
  config,
}: TemplateCoverProps): ReactElement {
  const language = cardLanguage(config?.language);
  const copy = ringCopy(language);
  const fonts = ringFonts(config?.style.fontPairId ?? "royal");
  const leading = scriptLeading(language);
  const names = draft !== undefined ? resolveCoverNames(draft, config?.occasionId ?? "engagement", language) : null;
  const occasion = draft !== undefined ? titleOf(draft) : "";
  const opening = phase !== "closed" && !reducedMotion;

  return (
    <div aria-hidden="true" lang={language} className={`${styles.cover} ${opening ? styles.opening : ""}`}>
      <div className={styles.scene}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={COVER_SCENE} alt="" draggable={false} className={styles.scenePicture} />
        <span className={styles.glow} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={COVER_LID} alt="" draggable={false} className={styles.lid} />
      </div>

      <span className={styles.veil} />
      <span className={styles.wash} />

      <div className={styles.pool}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={RING} alt="" draggable={false} className={styles.poolPicture} />
      </div>

      {reducedMotion ? null : (
        <div className={styles.sparks}>
          {SPARKS.map((spark, index) => (
            <span
              key={index}
              className={styles.spark}
              style={
                {
                  "--x": `${spark.x}rem`,
                  "--y": `${spark.y}rem`,
                  width: `${spark.size}px`,
                  height: `${spark.size}px`,
                  animationDelay: `${spark.wait}ms`,
                } as CSSProperties
              }
            />
          ))}
        </div>
      )}

      <div className={styles.coverWords}>
        <p className={styles.coverInvited} style={fonts.label}>
          {copy.invited}
        </p>
        <p className={styles.coverToThe} style={fonts.italic}>
          {copy.toThe(config?.occasionId ?? "engagement")}
        </p>
        {names !== null && names.kind === "pair" ? (
          <p className={styles.coverNames} style={{ ...fonts.names, lineHeight: leading }}>
            <span style={{ fontSize: nameSize(names.first, 3.5) }}>{names.first}</span>
            <span className={styles.coverAnd}>{language === "hi" ? "और" : "&"}</span>
            <span style={{ fontSize: nameSize(names.second, 3.5) }}>{names.second}</span>
          </p>
        ) : title !== undefined ? (
          <p className={styles.coverNames} style={{ ...fonts.names, lineHeight: leading }}>
            <span style={{ fontSize: nameSize(title, 3.2) }}>{title}</span>
          </p>
        ) : null}
        {occasion.length > 0 ? (
          <p className={styles.coverTitle} style={fonts.heading}>
            {occasion}
          </p>
        ) : null}
      </div>

      <p className={styles.coverPrompt} style={fonts.label}>
        {prompt}
      </p>
    </div>
  );
}

/* Fixed numbers, not random ones: how far each spark flies from the box, its size and its start. */
const SPARKS = [
  { x: -6.5, y: -9, size: 5, wait: 330 },
  { x: 5.8, y: -10.5, size: 4, wait: 380 },
  { x: -3.2, y: -13, size: 6, wait: 420 },
  { x: 2.4, y: -14.5, size: 4, wait: 360 },
  { x: 8.2, y: -6.2, size: 5, wait: 470 },
  { x: -8.6, y: -5.4, size: 4, wait: 510 },
  { x: 0.4, y: -17, size: 5, wait: 540 },
  { x: -5, y: -15.8, size: 4, wait: 600 },
  { x: 6.4, y: -15.2, size: 5, wait: 640 },
  { x: -1.6, y: -10, size: 4, wait: 700 },
] as const;
