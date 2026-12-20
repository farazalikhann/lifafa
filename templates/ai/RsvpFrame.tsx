import type { ReactElement, ReactNode } from "react";
import styles from "@/templates/ai/ai.module.css";
import { aiDesign } from "@/templates/ai/designs";
import { aiVars } from "@/templates/ai/shared";
import type { CardConfig, CardLanguage } from "@/types/card";

/** The band the reply is on, in the design's colours. What is on it is the card's own form, or its confirmation and the guest's pass. */
export default function AiRsvpFrame({
  children,
  language = "en",
  config,
}: {
  children: ReactNode;
  stage?: "form" | "confirmed";
  language?: CardLanguage;
  guestName?: string;
  config?: CardConfig;
}): ReactElement {
  return (
    <div
      lang={language}
      className={`${styles.band} ${styles.bandPanel} ${styles.reply}`}
      style={aiVars(aiDesign(config?.templateId))}
    >
      {children}
    </div>
  );
}
