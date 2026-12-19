"use client";

import type { ReactElement, ReactNode } from "react";
import styles from "@/templates/monisha-ivory/ivory.module.css";
import { Lotus } from "@/templates/monisha-ivory/Motifs";
import { useEnter } from "@/templates/monisha-ivory/useEnter";
import type { CardLanguage } from "@/types/card";

/**
 * The ivory panel the reply is on, in the arch's own crimson and gold lines
 * with its lotus at the head.
 *
 * ONLY THE PANEL. What is on it is the card's own reply form, or its
 * confirmation and the guest's pass, handed in as they are.
 */
export default function MonishaIvoryRsvpFrame({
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
      <div className={styles.replyPanel}>
        <Lotus className={styles.replyLotus} />
        {children}
      </div>
    </div>
  );
}
