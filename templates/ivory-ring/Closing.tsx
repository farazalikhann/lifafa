import type { ReactElement } from "react";
import { coverNameLine, resolveCoverNames } from "@/lib/cardFormat";
import { cardLanguage } from "@/lib/cardLanguage";
import styles from "@/templates/ivory-ring/ring.module.css";
import { nameSize, ringCopy, ringFonts, scriptLeading } from "@/templates/ivory-ring/shared";
import Sprig from "@/templates/ivory-ring/Sprig";
import type { CardConfig } from "@/types/card";
import type { EventDraft } from "@/types/event";

/** The end of the card: the sprig, "With love", and the couple's names. */
export default function IvoryRingClosing({ draft, config }: { draft: EventDraft; config: CardConfig }): ReactElement {
  const language = cardLanguage(config.language);
  const fonts = ringFonts(config.style.fontPairId);
  const names = resolveCoverNames(draft, config.occasionId, language);
  const line =
    names.kind === "pair"
      ? `${names.first} ${language === "hi" ? "और" : "&"} ${names.second}`
      : names.isPlaceholder
        ? ""
        : coverNameLine(names);

  return (
    <div lang={language} className={styles.closing}>
      <Sprig />
      {line.length > 0 ? (
        <>
          <p className={styles.withLove} style={fonts.italic}>
            {ringCopy(language).withLove}
          </p>
          <p className={styles.signed} style={{ ...fonts.names, fontSize: nameSize(line, 3.4), lineHeight: scriptLeading(language) + 0.1 }}>
            {line}
          </p>
        </>
      ) : null}
    </div>
  );
}
