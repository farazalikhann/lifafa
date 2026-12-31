import type { ReactElement } from "react";
import { coverNameLine, resolveCoverNames } from "@/lib/cardFormat";
import { storyPhotoAt } from "@/lib/cardStoryPhotos";
import { cardLanguage } from "@/lib/cardLanguage";
import { COUPLE } from "@/templates/lakeside-blush/art";
import styles from "@/templates/lakeside-blush/blush.module.css";
import Corner from "@/templates/lakeside-blush/Corner";
import { blushCopy, blushFonts, nameParts, nameSize, scriptLeading } from "@/templates/lakeside-blush/shared";
import type { CardConfig } from "@/types/card";
import type { EventDraft } from "@/types/event";

/** The end of the card: the couple among the lilies, "With love", and their names. */
export default function LakesideBlushClosing({ draft, config }: { draft: EventDraft; config: CardConfig }): ReactElement {
  const language = cardLanguage(config.language);
  const fonts = blushFonts(config.style.fontPairId);
  const names = resolveCoverNames(draft, config.occasionId, language);
  const own = storyPhotoAt(config, "closing");
  /* Signed with the names alone: a pet name is for the invitation. */
  const pair = names.kind === "pair" ? [nameParts(names.first).name, nameParts(names.second).name] : null;
  const and = language === "hi" ? "और" : "&";
  const line =
    pair !== null
      ? `${pair[0]} ${and} ${pair[1]}`
      : names.kind === "pair" || names.isPlaceholder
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
            {pair !== null ? (
              /* A hook for a card's own styling (CardConfig.customCss): which of them signs first. */
              <span data-signed="" className={styles.signedPair}>
                <span>{pair[0]}</span> <span>{and}</span> <span>{pair[1]}</span>
              </span>
            ) : (
              line
            )}
          </p>
        </>
      ) : null}
      <div className={styles.closingScene}>
        {own !== null ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={own.src} alt={own.alt} loading="lazy" decoding="async" draggable={false} className={styles.closingCouple} />
        ) : (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={COUPLE} alt="" width={755} height={900} loading="lazy" decoding="async" draggable={false} className={styles.closingCouple} />
        )}
        <Corner at="bottomLeft" className={styles.closingCorner} />
        <Corner at="bottomRight" className={styles.closingCorner} />
      </div>
    </div>
  );
}
