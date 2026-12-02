"use client";

import type { CSSProperties, ReactElement } from "react";
import GoldFlower from "@/components/invite/covers/GoldFlower";
import { initialOf, initialsOf } from "@/components/invite/covers/initials";
import { useShowPlaceholders } from "@/components/card/placeholders";
import { formatWhen, placeholderOpacity, resolveCoverNames } from "@/lib/cardFormat";
import { cardTopGreeting, cardTopImage } from "@/lib/cardTopImage";
import { dateRevealOf } from "@/lib/royalScroll";
import { ART } from "@/templates/mulmul/art";
import styles from "@/templates/mulmul/mulmul.module.css";
import { mulmulCopy, scriptLeading, type MulmulFonts } from "@/templates/mulmul/shared";
import { useEnter } from "@/templates/mulmul/useEnter";
import type { CardConfig, CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";

/** The longer of the two names, in letters: what sets how large the names may be inside the arch. */
function longestName(names: ReturnType<typeof resolveCoverNames>): number {
  if (names.kind === "pair") {
    return Math.max(Array.from(names.first).length, Array.from(names.second).length);
  }

  return Array.from(names.text).length;
}

/**
 * The first screen: the ivory arch the veil lifts off, which the cover's film
 * ends on, with the couple's initials in its round medallion and, in the
 * plain ivory under it, "Together with their families", their names and the
 * date.
 *
 * THE SAME PICTURE IN THE SAME FRAME AS THE FILM'S LAST. The arch is laid in
 * a box as wide as the cover's veil (up to 30rem) and as tall as the screen,
 * with object-fit: cover, so the cover fades onto exactly what it was
 * showing. The words are set on the picture itself (`.heroFrame`, which
 * knows how large the picture is drawn), so they stay in the medallion and
 * inside the arch, clear of its embroidered border, on any screen.
 *
 * THE WORDS COME UP IN THREE STEPS as the cover lets the card go: the
 * initials, then the line and the names, then the date. Under reduced motion
 * they only fade.
 *
 * The picture is one the cover waits for, so it is in before the cover is
 * drawn. A card Lifafa gave its own picture or opening line (CardConfig.
 * topImage, topGreeting) has them first, above the line, inside the arch.
 */
export default function MulmulHero({
  draft,
  config,
  language,
  minHeight,
  band,
  fonts,
}: {
  draft: EventDraft;
  config: CardConfig;
  language: CardLanguage;
  /** The section's own height: the screen, less a demo's bar. */
  minHeight: string;
  /** The picture's height: the whole screen, as the cover's is. */
  band: string;
  fonts: MulmulFonts;
}): ReactElement {
  const showPlaceholders = useShowPlaceholders();
  const { ref, entered } = useEnter<HTMLElement>();
  const copy = mulmulCopy(language);
  const names = resolveCoverNames(draft, config.occasionId, language);
  const named = !(names.kind === "line" && names.isPlaceholder);
  const topImage = cardTopImage(config);
  const greeting = cardTopGreeting(config);

  /* Left off where the host hid the date behind a panel, which this would give away. */
  const reveal = dateRevealOf(config.dateReveal, config.scratchTarget);
  const dateHidden = config.scratchTarget === "date" || reveal === "scratch" || reveal === "tear";
  const when = dateHidden ? null : formatWhen(draft.eventDate, "", language);

  const initials: readonly string[] = !named
    ? []
    : names.kind === "pair"
      ? [initialOf(names.first), initialOf(names.second)]
      : [initialsOf(names.text)];

  /* Large script for a short name, a little smaller for a long one, so a name keeps to its line inside the arch. */
  const longest = longestName(names);
  const namesScale = longest > 18 ? 0.056 : longest > 13 ? 0.064 : 0.074;

  const step = (order: number): CSSProperties => ({ "--mm-delay": `${200 + order * 420}ms` }) as CSSProperties;

  return (
    <section
      ref={ref}
      className={`${styles.hero} ${entered ? styles.heroIn : ""}`}
      style={{ minHeight, "--mm-band": band } as CSSProperties}
    >
      <div className={styles.heroArt} style={{ height: band }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ART.hero} alt="" draggable={false} decoding="async" className={styles.heroPicture} />

        <div className={styles.heroFrame}>
          {/* Step one: the initials in the medallion. */}
          <div className={styles.medallion}>
            <div className={`${styles.medallionInner} ${styles.heroLine}`} style={step(0)}>
              {initials.length === 0 ? (
                <GoldFlower hi="#f3d6c8" body="#c9826b" lo="#8f4f3c" className="w-[45%]" />
              ) : (
                <span
                  className={styles.medallionInitials}
                  style={{
                    ...fonts.names,
                    lineHeight: scriptLeading(language),
                  }}
                >
                  <span>{initials[0]}</span>
                  {initials.length > 1 ? (
                    <>
                      <span className={styles.medallionAnd} style={fonts.heading}>
                        &amp;
                      </span>
                      <span>{initials[1]}</span>
                    </>
                  ) : null}
                </span>
              )}
            </div>
          </div>

          <div className={styles.arch}>
            {topImage !== null ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={topImage.src}
                alt={topImage.alt}
                draggable={false}
                decoding="async"
                className={styles.heroLine}
                style={{
                  ...step(1),
                  width: `${Math.min(topImage.width, 64) / 16}rem`,
                  maxWidth: "40%",
                }}
              />
            ) : null}

            {greeting !== null ? (
              <p
                lang={greeting.lang.length > 0 ? greeting.lang : undefined}
                className={`${styles.archLead} ${styles.heroLine}`}
                style={{ ...step(1), ...fonts.heading }}
              >
                {greeting.text}
              </p>
            ) : null}

            {/* Step two: the line and the names. */}
            <p className={`${styles.archTogether} ${styles.heroLine}`} style={{ ...step(1), ...fonts.body }}>
              {copy.together}
            </p>

            {/*
              One name to a line, with the "&" between: a line of its own each
              way is what keeps two full names from breaking mid-name.
            */}
            <p
              className={`${styles.archNames} ${styles.heroLine}`}
              style={
                {
                  ...step(1),
                  ...fonts.names,
                  lineHeight: scriptLeading(language),
                  "--mm-names": String(namesScale),
                } as CSSProperties
              }
            >
              {names.kind === "pair" ? (
                <>
                  <span>{names.first}</span>
                  <span className={styles.archAnd} style={fonts.heading}>
                    &amp;
                  </span>
                  <span>{names.second}</span>
                </>
              ) : names.isPlaceholder ? (
                /* The editor's "Your names", fainter than a name; nothing for a guest. */
                showPlaceholders ? (
                  <span style={{ opacity: placeholderOpacity(true, "primary") }}>{names.text}</span>
                ) : null
              ) : (
                names.text
              )}
            </p>

            {/* Step three: the date. */}
            {when !== null ? (
              <>
                <span aria-hidden="true" className={`${styles.archRule} ${styles.heroLine}`} style={step(2)} />
                <p className={`${styles.archDate} ${styles.heroLine}`} style={{ ...step(2), ...fonts.heading }}>
                  {when}
                </p>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
