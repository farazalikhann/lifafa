"use client";

import type { ReactElement, ReactNode } from "react";
import styles from "@/templates/ivory-ring/ring.module.css";
import Sprig from "@/templates/ivory-ring/Sprig";
import { useEnter } from "@/templates/ivory-ring/useEnter";
import type { CardLanguage } from "@/types/card";

/**
 * The sheet the reply is on, in two gold hairlines with the sprig at its head.
 *
 * ONLY THE SHEET. What is on it is the card's own reply form, or its
 * confirmation and the guest's pass, handed in as they are.
 */
export default function IvoryRingRsvpFrame({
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
        <Sprig className={styles.replySprig} />
        {children}
      </div>
    </div>
  );
}
