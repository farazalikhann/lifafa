import type { ReactElement } from "react";
import { coverNameLine, resolveCoverNames } from "@/lib/cardFormat";
import { cardLanguage } from "@/lib/cardLanguage";
import { COUPLE } from "@/templates/lakeside-blush/art";
import styles from "@/templates/lakeside-blush/blush.module.css";
import Corner from "@/templates/lakeside-blush/Corner";
import { blushCopy, blushFonts, nameSize, scriptLeading } from "@/templates/lakeside-blush/shared";
import type { CardConfig } from "@/types/card";
import type { EventDraft } from "@/types/event";

/** The end of the card: the couple among the lilies, "With love", and their names. */
export default function LakesideBlushClosing({ draft, config }: { draft: EventDraft; config: CardConfig }): ReactElement {
  const language = cardLanguage(config.language);
  const fonts = blushFonts(config.style.fontPairId);
  const names = resolveCoverNames(draft, config.occasionId, language);
  const line =
    names.kind === "pair"
      ? `${names.first} ${language === "hi" ? "और" : "&"} ${names.second}`
      : names.isPlaceholder
        ? ""
        : coverNameLine(names);

  return (
    <div lang={language} className={styles.closing}>
      {line.length > 0 ? (
        <>
          <p className={styles.withLove} style={fonts.script}>
            {blushCopy(language).withLove}
          </p>
          <p className={styles.signed} style={{ ...fonts.names, fontSize: nameSize(line, 0.8), lineHeight: scriptLeading(language) + 0.1 }}>
            {line}
          </p>
        </>
      ) : null}
      <div className={styles.closingScene}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={COUPLE} alt="" width={755} height={900} loading="lazy" decoding="async" draggable={false} className={styles.closingCouple} />
        <Corner at="bottomLeft" className={styles.closingCorner} />
        <Corner at="bottomRight" className={styles.closingCorner} />
      </div>
    </div>
  );
}
