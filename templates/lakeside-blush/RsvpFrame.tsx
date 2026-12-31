"use client";

import type { ReactElement, ReactNode } from "react";
import styles from "@/templates/lakeside-blush/blush.module.css";
import Corner from "@/templates/lakeside-blush/Corner";
import Sprig from "@/templates/lakeside-blush/Sprig";
import { useEnter } from "@/templates/lakeside-blush/useEnter";
import type { CardLanguage } from "@/types/card";

/**
 * The sheet the reply is on, in two gold hairlines with roses at its head.
 *
 * ONLY THE SHEET. What is on it is the card's own reply form, or its
 * confirmation and the guest's pass, handed in as they are.
 */
export default function LakesideBlushRsvpFrame({
  children,
  language = "en",
}: {
  children: ReactNode;
  stage?: "form" | "confirmed";
  language?: CardLanguage;
  guestName?: string;
}): ReactElement {
  const { ref, entered } = useEnter<HTMLDivElement>();

  return (
    <div ref={ref} lang={language} className={`${styles.reply} ${styles.reveal} ${entered ? styles.revealIn : ""}`}>
      <div className={styles.replySheet}>
        <Corner at="topLeft" className={styles.replyCorner} />
        <Corner at="topRight" className={styles.replyCorner} />
        <Sprig className={styles.replySprig} />
        {children}
      </div>
    </div>
  );
}
