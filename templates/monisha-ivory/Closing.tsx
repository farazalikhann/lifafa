import type { ReactElement } from "react";
import { cardLanguage } from "@/lib/cardLanguage";
import styles from "@/templates/monisha-ivory/ivory.module.css";
import { LotusRule } from "@/templates/monisha-ivory/Motifs";
import { ivoryCopy, ivoryFonts, scriptLeading } from "@/templates/monisha-ivory/shared";
import type { CardConfig } from "@/types/card";
import type { EventDraft } from "@/types/event";

/**
 * The end of the card: the small lotus the arch ends on, and no words. The
 * reply form is the last thing this card says.
 *
 * Except on a card Lifafa set `closingFrom` on, for a family that asked to
 * sign it: "With love" and their name, under the lotus.
 */
export default function MonishaIvoryClosing({
  config,
}: {
  draft: EventDraft;
  config: CardConfig;
}): ReactElement {
  const from = typeof config.closingFrom === "string" ? config.closingFrom.trim() : "";
  const lotus = (
    <div aria-hidden="true" className={styles.closing}>
      <LotusRule />
    </div>
  );

  if (from.length === 0) {
    return lotus;
  }

  const language = cardLanguage(config.language);
  const fonts = ivoryFonts(config.style.fontPairId);

  return (
    <>
      {lotus}
      <div lang={language} className={styles.signed}>
        <p className={styles.kicker} style={fonts.label}>
          <span aria-hidden="true" className={styles.kickerRule} />
          {ivoryCopy(language).withLove}
          <span aria-hidden="true" className={styles.kickerRule} />
        </p>
        <p className={styles.signedBy} style={{ ...fonts.names, lineHeight: scriptLeading(language) + 0.1 }}>
          {from}
        </p>
      </div>
    </>
  );
}
