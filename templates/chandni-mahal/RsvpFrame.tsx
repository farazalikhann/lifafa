"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { ART } from "@/templates/chandni-mahal/art";
import styles from "@/templates/chandni-mahal/chandni.module.css";
import { useEnter } from "@/templates/chandni-mahal/useEnter";
import { useLater } from "@/templates/chandni-mahal/useLater";
import type { CardLanguage } from "@/types/card";

/* The firework once the reply is in: twenty sparks at most, out from one point and fading. */
const SPARKS = 20;
const SPARK_MS = 1300;

/**
 * The reply, on an ivory card standing on candle-lit steps: the steps are a
 * band behind the card's foot, with the candles' glow rising behind it.
 *
 * ONLY THE CARD AND THE STEPS. What is on the card is the card's own reply
 * form, or its confirmation and the guest's pass, handed in as they are:
 * Accept, Decline, Maybe, how many are coming, every check and the request
 * itself are the shared form's (`replyTheme` in shared.ts sets them in plum
 * on ivory).
 *
 * THE REPLY SENT: one small firework of gold sparks (twenty at most,
 * transform and opacity only) bursts once over the card as the thank-you
 * takes the form's place. Not when the page opens on a reply already sent,
 * and never under reduced motion.
 *
 * The steps are asked for only once the cover has let the card go.
 */
export default function ChandniMahalRsvpFrame({
  children,
  stage = "form",
  language = "en",
}: {
  children: ReactNode;
  stage?: "form" | "confirmed";
  language?: CardLanguage;
  guestName?: string;
}): ReactElement {
  const { ref, entered } = useEnter<HTMLDivElement>();
  const later = useLater();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const burstRef = useRef<HTMLSpanElement>(null);
  const previousStage = useRef(stage);
  const [burst, setBurst] = useState<number>(0);

  /* The reply landing: told by the page, through `stage`. */
  useLayoutEffect(() => {
    const was = previousStage.current;
    previousStage.current = stage;

    if (was === "form" && stage === "confirmed" && !reducedMotion) {
      setBurst((count) => count + 1);
    }
  }, [stage, reducedMotion]);

  useEffect(() => {
    const layer = burstRef.current;

    if (burst === 0 || layer === null || reducedMotion) {
      return;
    }

    const sparks = Array.from(layer.children) as HTMLElement[];

    sparks.forEach((spark, index) => {
      if (typeof spark.animate !== "function") {
        return;
      }

      /* Round the whole circle, each its own reach, then sinking a little as it fades. */
      const angle = (360 * index) / SPARKS + ((index * 37) % 13) - 6;
      const reach = 54 + ((index * 53) % 34);
      const turn = (Math.PI * angle) / 180;
      const x = Math.cos(turn) * reach;
      const y = Math.sin(turn) * reach;
      const size = 0.6 + ((index * 29) % 5) / 10;

      spark.animate(
        [
          { transform: "translate3d(0, 0, 0) scale(0.2)", opacity: 0 },
          { opacity: 1, offset: 0.12 },
          { transform: `translate3d(${x}px, ${y}px, 0) scale(${size})`, opacity: 1, offset: 0.55 },
          { transform: `translate3d(${x * 1.12}px, ${y + 26}px, 0) scale(${size * 0.6})`, opacity: 0 },
        ],
        {
          duration: SPARK_MS,
          delay: (index % 4) * 30,
          easing: "cubic-bezier(0.15, 0.7, 0.3, 1)",
          fill: "both",
        },
      );
    });
  }, [burst, reducedMotion]);

  return (
    <div ref={ref} lang={language} className={`${styles.palette} ${styles.reply} ${entered ? styles.revealIn : ""}`}>
      <span aria-hidden="true" className={styles.replyGlow} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={later ? ART.steps : undefined}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        draggable={false}
        className={styles.replySteps}
      />

      <div className={`${styles.reveal} ${styles.replyCard}`}>{children}</div>

      <span ref={burstRef} aria-hidden="true" className={styles.replyBurst}>
        {burst > 0 && !reducedMotion
          ? Array.from({ length: SPARKS }, (_, index) => (
              <span key={`${burst}-${index}`} className={index % 3 === 2 ? styles.sparkCandle : styles.sparkGold} />
            ))
          : null}
      </span>
    </div>
  );
}
