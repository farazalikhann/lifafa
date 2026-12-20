import type { ReactElement } from "react";
import { cardLanguage } from "@/lib/cardLanguage";
import styles from "@/templates/ai/ai.module.css";
import { aiDesign } from "@/templates/ai/designs";
import AiNames from "@/templates/ai/Names";
import { aiCopy, aiFonts, aiNames, aiVars } from "@/templates/ai/shared";
import type { CardConfig } from "@/types/card";
import type { EventDraft } from "@/types/event";

/** The end of the card: "With love" and the names. */
export default function AiClosing({ draft, config }: { draft: EventDraft; config: CardConfig }): ReactElement | null {
  const language = cardLanguage(config.language);
  const fonts = aiFonts(config.style.fontPairId);
  const names = aiNames(draft, config.occasionId, language, false);

  if (names === null) {
    return null;
  }

  return (
    <div lang={language} className={styles.closing} style={aiVars(aiDesign(config.templateId))}>
      <p className={styles.heading} style={fonts.heading}>
        {aiCopy(language).withLove}
      </p>
      <div className={styles.closingNames}>
        <AiNames names={names} language={language} fonts={fonts} fullRem={2.25} />
      </div>
    </div>
  );
}
