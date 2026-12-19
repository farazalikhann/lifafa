"use client";

import type { ReactElement } from "react";
import { useShowPlaceholders } from "@/components/card/placeholders";
import { useCardStill } from "@/hooks/useCardStill";
import { placeholderOpacity, resolveCoverNames } from "@/lib/cardFormat";
import { cardTopGreeting, cardTopImage } from "@/lib/cardTopImage";
import styles from "@/templates/monisha-ivory/ivory.module.css";
import { Lotus, LotusRule } from "@/templates/monisha-ivory/Motifs";
import {
  familyLines,
  ivoryCopy,
  nameSize,
  scriptLeading,
  type FamilyLines,
  type IvoryFonts,
} from "@/templates/monisha-ivory/shared";
import type { CardConfig, CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";

/**
 * The first screen: an ivory arch in crimson and gold, with the blessing, the
 * bride and the groom, each over their own family and address, and the line
 * that invites.
 *
 * WHERE EACH WORD COMES FROM. The names are the host's two names. Under each,
 * the "parents" field (its grandparents on a line of their own: familyLines
 * in shared.ts) and the "city" field, which holds a whole address as well.
 * The last line is the host's note, and the card's own where there is none.
 *
 * ABOVE THE NAMES, AND NOWHERE ELSE, a card Lifafa gave a picture of its own
 * (CardConfig.topImage: a gold Ganesh) has it in the lotus's place, and one given
 * an opening line (topGreeting) opens with that instead of the blessing.
 *
 * Nothing here waits to come in: the arch is there as the ribbon gives way.
 *
 * The arch's ivory is a layer of its own behind the petals, and its words are
 * in front of them, so petals fall down the paper and never over a name.
 */
export default function MonishaIvoryHero({
  draft,
  config,
  language,
  fonts,
  showFamily,
  showMessage,
}: {
  draft: EventDraft;
  config: CardConfig;
  language: CardLanguage;
  fonts: IvoryFonts;
  /** The host's switches for the families and the note, which are part of this screen here. */
  showFamily: boolean;
  showMessage: boolean;
}): ReactElement {
  const showPlaceholders = useShowPlaceholders();
  const still = useCardStill();
  const copy = ivoryCopy(language);
  const names = resolveCoverNames(draft, config.occasionId, language);
  const topImage = cardTopImage(config);
  const greeting = cardTopGreeting(config);
  const [one, two] = familyLines(draft, language);
  const message = showMessage ? draft.message.trim() : "";

  return (
    <section className={styles.hero} data-first-screen="">
      <div className={styles.arch}>
        <div aria-hidden="true" className={styles.archPaper} />

        {topImage !== null ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={topImage.src}
            alt={topImage.alt}
            draggable={false}
            decoding="async"
            className={styles.topImage}
            style={{ width: `${topImage.width / 16}rem` }}
          />
        ) : (
          <Lotus className={styles.archLotus} />
        )}

        <p
          lang={greeting !== null && greeting.lang.length > 0 ? greeting.lang : undefined}
          className={styles.blessing}
          style={fonts.label}
        >
          {greeting?.text ?? copy.blessings}
        </p>
        <p className={styles.union} style={fonts.heading}>
          {copy.union}
        </p>
        <p className={styles.together} style={fonts.label}>
          {copy.families}
        </p>

        {names.kind === "pair" ? (
          <>
            <Person
              label={copy[one.side]}
              name={names.first}
              lines={showFamily ? one : null}
              address={showFamily ? (draft.partyOneCity ?? "") : ""}
              language={language}
              fonts={fonts}
            />
            <div aria-hidden="true" className={styles.ampersand} style={fonts.names}>
              <span className={styles.ampersandRule} />
              <span>&amp;</span>
              <span className={`${styles.ampersandRule} ${styles.ampersandRuleEnd}`} />
            </div>
            <Person
              label={copy[two.side]}
              name={names.second}
              lines={showFamily ? two : null}
              address={showFamily ? (draft.partyTwoCity ?? "") : ""}
              language={language}
              fonts={fonts}
            />
          </>
        ) : names.isPlaceholder && !showPlaceholders ? null : (
          <h1
            className={styles.name}
            style={{
              ...fonts.names,
              fontSize: nameSize(names.text, 48),
              lineHeight: scriptLeading(language),
              opacity: placeholderOpacity(names.isPlaceholder, "primary"),
            }}
          >
            {names.text}
          </h1>
        )}

        <p className={styles.request} style={fonts.italic}>
          {message.length > 0 ? message : copy.request}
        </p>

        <div className={styles.archFoot}>
          <LotusRule />
        </div>
      </div>

      {still ? null : (
        <div aria-hidden="true" className={styles.scrollCue} style={fonts.label}>
          <span>{copy.scroll}</span>
          <span className={styles.scrollMouse}>
            <span className={styles.scrollDot} />
          </span>
        </div>
      )}
    </section>
  );
}

function Person({
  label,
  name,
  lines,
  address,
  language,
  fonts,
}: {
  label: string;
  name: string;
  lines: FamilyLines | null;
  address: string;
  language: CardLanguage;
  fonts: IvoryFonts;
}): ReactElement {
  return (
    <div className={styles.person}>
      <p className={styles.personLabel} style={fonts.label}>
        {label}
      </p>
      <h1
        className={styles.name}
        style={{ ...fonts.names, fontSize: nameSize(name, 48), lineHeight: scriptLeading(language) }}
      >
        {name}
      </h1>
      {lines !== null && lines.parents.length > 0 ? (
        <p className={styles.parents} style={fonts.body}>
          {lines.parents}
        </p>
      ) : null}
      {lines !== null && lines.grandparents.length > 0 ? (
        <p className={styles.grandparents} style={fonts.italic}>
          {lines.grandparents}
        </p>
      ) : null}
      {address.trim().length > 0 ? (
        <p className={styles.address} style={fonts.body}>
          {address.trim()}
        </p>
      ) : null}
    </div>
  );
}
