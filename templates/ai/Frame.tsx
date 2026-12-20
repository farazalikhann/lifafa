import type { CSSProperties, ReactElement, ReactNode } from "react";
import styles from "@/templates/ai/ai.module.css";
import { aiFrame, type AiDesign } from "@/templates/ai/designs";

/**
 * The design's art, filling the box it is in, with what it is handed in the
 * art's clear middle.
 *
 * The middle is placed on the picture, not on the screen: the two are one box
 * (.frame), so the words stay inside the border at any shape of phone. The
 * first screen and the closed cover both use it, so the art is in the same
 * place in both and opening moves nothing but what is in the middle.
 */
export default function AiFrame({
  design,
  height,
  children,
}: {
  design: AiDesign;
  /** How tall the box is, as CSS: what keeps the art a phone's width on a wide screen. */
  height: string;
  children: ReactNode;
}): ReactElement {
  return (
    <div className={styles.stage} style={{ "--ai-height": height } as CSSProperties}>
      <div className={styles.frame}>
        {/* The card's one picture, and what the cover waits for (config.ts). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={aiFrame(design)}
          alt=""
          width={1080}
          height={1920}
          draggable={false}
          decoding="async"
          fetchPriority="high"
          className={styles.art}
        />
        <div className={styles.clear}>{children}</div>
      </div>
    </div>
  );
}
