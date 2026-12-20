import type { ReactElement } from "react";
import type { CoverNames } from "@/lib/cardFormat";
import styles from "@/templates/ai/ai.module.css";
import { nameLines, namesLeading, namesSize, type AiFonts } from "@/templates/ai/shared";
import type { CardLanguage } from "@/types/card";

/**
 * The names in the design's script, each on a line of its own (a long one on
 * two) with the joining word between them, as large as `fullRem` and never
 * wider than the container they stand in.
 */
export default function AiNames({
  names,
  language,
  fonts,
  fullRem,
}: {
  names: CoverNames;
  language: CardLanguage;
  fonts: AiFonts;
  fullRem: number;
}): ReactElement {
  const first = nameLines(names.kind === "pair" ? names.first : names.text, fonts.pair);
  const second = names.kind === "pair" ? nameLines(names.second, fonts.pair) : [];

  return (
    <p
      className={styles.names}
      style={{
        ...fonts.names,
        fontSize: namesSize([...first, ...second], fonts.pair, fullRem),
        lineHeight: namesLeading(language),
      }}
    >
      {first.map((line) => (
        <span key={line}>{line}</span>
      ))}
      {names.kind === "pair" ? (
        <span className={styles.joiner} style={{ ...fonts.heading, letterSpacing: "normal" }}>
          {names.joiner}
        </span>
      ) : null}
      {second.map((line) => (
        <span key={line}>{line}</span>
      ))}
    </p>
  );
}
