"use client";

import type { ReactElement } from "react";
import { resolveCoverNames } from "@/lib/cardFormat";
import { cardLanguage } from "@/lib/cardLanguage";
import { storyPhotoAt } from "@/lib/cardStoryPhotos";
import { JHAROKHA, SCENE, SHUTTER } from "@/templates/lakeside-blush/art";
import styles from "@/templates/lakeside-blush/blush.module.css";
import Name from "@/templates/lakeside-blush/Name";
import { blushCopy, blushFonts, isCeremony, scriptLeading, titleShown } from "@/templates/lakeside-blush/shared";
import type { TemplateCoverProps } from "@/templates/types";

/**
 * Lakeside Blush's opening: a carved ivory jharokha hung with climbing roses,
 * its shutters closed. One tap and they swing back on the couple by the lake;
 * the window comes up to the guest, who goes in through it to the card's
 * first screen, which is that same scene. The times are in coverTiming.ts.
 *
 * The scene at the end lies exactly where Hero.tsx draws it (`.scene` in
 * blush.module.css, which both use), so nothing jumps as the cover goes. Only
 * transform and opacity move. Under reduced motion the shell keeps the window
 * closed and crossfades to the card.
 */
export default function LakesideBlushCover({
  phase,
  reducedMotion,
  title,
  prompt,
  draft,
  config,
}: TemplateCoverProps): ReactElement {
  const language = cardLanguage(config?.language);
  const copy = blushCopy(language);
  const fonts = blushFonts(config?.style.fontPairId ?? "royal");
  const leading = scriptLeading(language);
  const occasionId = config?.occasionId ?? "engagement";
  const names = draft !== undefined ? resolveCoverNames(draft, occasionId, language) : null;
  const occasion = draft !== undefined ? titleShown(draft, occasionId) : "";
  /* The couple's own picture, on a card that has one, exactly where Hero.tsx draws it. */
  const scene = (config !== undefined ? storyPhotoAt(config, "first")?.src : undefined) ?? SCENE;
  const opening = phase !== "closed" && !reducedMotion;

  return (
    <div aria-hidden="true" lang={language} className={`${styles.cover} ${opening ? styles.opening : ""}`}>
      <div className={styles.coverPaper} />

      <div className={styles.coverWords}>
        <p className={styles.invited} style={fonts.script}>
          {copy.invited}
        </p>
        <p className={styles.toThe} style={fonts.body}>
          {copy.toThe(occasionId, draft !== undefined && isCeremony(draft, occasionId))}
        </p>
        {names !== null && names.kind === "pair" ? (
          <p className={styles.names} style={{ ...fonts.names, lineHeight: leading }}>
            <Name>{names.first}</Name>
            <span className={styles.and}>{language === "hi" ? "और" : "&"}</span>
            <Name>{names.second}</Name>
          </p>
        ) : title !== undefined ? (
          <p className={styles.names} style={{ ...fonts.names, lineHeight: leading }}>
            <Name>{title}</Name>
          </p>
        ) : null}
        {occasion.length > 0 ? (
          <p className={styles.heroTitle} style={fonts.label}>
            {occasion}
          </p>
        ) : null}
      </div>

      <div className={styles.window}>
        <div className={styles.view}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={scene} alt="" draggable={false} className={styles.viewPicture} />
          <span className={`${styles.leaf} ${styles.leafLeft}`} style={{ backgroundImage: `url(${SHUTTER})` }} />
          <span className={`${styles.leaf} ${styles.leafRight}`}>
            <span className={styles.leafMirror} style={{ backgroundImage: `url(${SHUTTER})` }} />
          </span>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={JHAROKHA} alt="" draggable={false} className={styles.windowPicture} />
      </div>

      <div className={styles.arrival}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={scene} alt="" draggable={false} className={styles.scene} />
      </div>

      <p className={styles.coverPrompt} style={fonts.label}>
        {prompt}
      </p>
    </div>
  );
}
