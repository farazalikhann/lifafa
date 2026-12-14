"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactElement } from "react";
import { useShowPlaceholders } from "@/components/card/placeholders";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { calendarPageText, hasEventTime, placeholderOpacity, resolveCoverNames } from "@/lib/cardFormat";
import { cardTopGreeting, cardTopImage } from "@/lib/cardTopImage";
import { dateRevealOf } from "@/lib/royalScroll";
import { ART } from "@/templates/chandni-mahal/art";
import styles from "@/templates/chandni-mahal/chandni.module.css";
import { chandniCopy, scriptLeading, type ChandniFonts } from "@/templates/chandni-mahal/shared";
import { useEnter } from "@/templates/chandni-mahal/useEnter";
import { useFit } from "@/templates/chandni-mahal/useFit";
import { useLater } from "@/templates/chandni-mahal/useLater";
import { useShown } from "@/templates/chandni-mahal/useShown";
import type { CardConfig, CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";

/* The three steps the words come up in, after the film: the line, the names, the date. */
const STEP_MS = 420;
const FIRST_STEP_MS = 200;
/* The sparkles over the dome: once the date is up. */
const BURST_AFTER_MS = FIRST_STEP_MS + 2 * STEP_MS + 700;
const BURST_MS = 1500;
/* Twenty-four at most: gold and blush, alternately. */
const BURST = 24;

/** The longer of the two names, in letters: what sets how large the names may be in the doorway. */
function longestName(names: ReturnType<typeof resolveCoverNames>): number {
  if (names.kind === "pair") {
    return Math.max(Array.from(names.first).length, Array.from(names.second).length);
  }

  return Array.from(names.text).length;
}

/**
 * The first screen: the open gates the film ends on, with the lit floral
 * arch inside, and in the bright doorway "Together with their families",
 * the couple's names in large script and, on the marble threshold, the date.
 *
 * THE SAME PICTURE IN THE SAME FRAME AS THE FILM'S LAST. The gates are laid
 * in a box as wide as the cover (up to 30rem) and as tall as the screen,
 * with object-fit: cover, so the cover fades onto exactly what it was
 * showing. The words are set on the picture itself (`.paint`, which knows
 * how large the picture is drawn), so they stay in the doorway on any
 * screen; a long name is set smaller until it fits there (useFit).
 *
 * THE WORDS COME UP IN THREE STEPS as the cover lets the card go: the line,
 * the names, the date. Then, once, a soft burst of gold and blush sparkles
 * over the dome (twenty-four at most, transform and opacity only). The three
 * hanging lanterns sway very gently at both top corners while the hero is on
 * screen. Nothing covers the names. Under reduced motion the words only fade
 * and nothing bursts or sways.
 *
 * The picture is one the cover waits for, so it is in before the cover is
 * drawn. A card Lifafa gave its own picture or opening line (CardConfig.
 * topImage, topGreeting) has them first, over the line, in the doorway.
 */
export default function ChandniMahalHero({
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
  /** The section's own height: the screen, less a demo's bar and a strip pinned over the top. */
  minHeight: string;
  /** The picture's height: the screen under a strip pinned over the top, as the cover's is. */
  band: string;
  fonts: ChandniFonts;
}): ReactElement {
  const showPlaceholders = useShowPlaceholders();
  const later = useLater();
  const [lanternsIn, setLanternsIn] = useState<boolean>(false);
  const { ref, entered } = useEnter<HTMLElement>();
  const shown = useShown<HTMLDivElement>();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const burstRef = useRef<HTMLSpanElement>(null);
  const burst = useRef<boolean>(false);
  const copy = chandniCopy(language);
  const names = resolveCoverNames(draft, config.occasionId, language);
  const topImage = cardTopImage(config);
  const greeting = cardTopGreeting(config);

  /* Left off where the host hid the date behind a panel, which this would give away. */
  const reveal = dateRevealOf(config.dateReveal, config.scratchTarget);
  const dateHidden = config.scratchTarget === "date" || reveal === "scratch" || reveal === "tear";
  const page = dateHidden ? null : calendarPageText(draft.eventDate, draft.eventTime, language);
  const time = page !== null && page.time !== null && hasEventTime(draft.eventTime) ? page.time : null;

  /* Large script for a short name, smaller for a long one; useFit takes it the rest of the way. */
  const longest = longestName(names);
  const namesScale = longest > 18 ? 0.056 : longest > 13 ? 0.064 : 0.074;
  const namesKey = names.kind === "pair" ? `${names.first}|${names.second}` : names.text;
  const wordsRef = useFit<HTMLDivElement>(`${namesKey}|${language}|${greeting?.text ?? ""}|${topImage?.src ?? ""}`);

  /* ───── The sparkles over the dome, once. ───── */

  useEffect(() => {
    const layer = burstRef.current;

    if (!entered || reducedMotion || burst.current || layer === null) {
      return;
    }

    const timer = window.setTimeout(() => {
      burst.current = true;
      const sparks = Array.from(layer.children) as HTMLElement[];
      /* How wide the picture is drawn, read once: every reach is a share of it. */
      const width = layer.parentElement?.clientWidth ?? 400;

      sparks.forEach((spark, index) => {
        if (typeof spark.animate !== "function") {
          return;
        }

        /* Out all round from one point, a little more upward, each its own way; falling a touch as it fades. */
        const angle = (360 * index) / BURST + ((index * 37) % 13) - 6;
        const turn = (Math.PI * angle) / 180;
        const reach = 0.11 + ((index * 53) % 7) / 100;
        const x = Math.cos(turn) * reach * width;
        const y = (Math.sin(turn) * reach * 0.85 - 0.02) * width;
        const fall = 0.05 * width;
        const size = 0.7 + ((index * 29) % 5) / 10;

        spark.animate(
          [
            { transform: "translate3d(0, 0, 0) scale(0.3)", opacity: 0 },
            { opacity: 1, offset: 0.12 },
            {
              transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${size})`,
              opacity: 0.95,
              offset: 0.55,
            },
            {
              transform: `translate3d(${(x * 1.12).toFixed(1)}px, ${(y + fall).toFixed(1)}px, 0) scale(${(size * 0.6).toFixed(2)})`,
              opacity: 0,
            },
          ],
          {
            duration: BURST_MS,
            delay: (index % 6) * 30,
            easing: "cubic-bezier(0.2, 0.7, 0.3, 1)",
            fill: "both",
          },
        );
      });
    }, BURST_AFTER_MS);

    return () => window.clearTimeout(timer);
  }, [entered, reducedMotion]);

  const step = (order: number): CSSProperties => ({ "--cm-delay": `${FIRST_STEP_MS + order * STEP_MS}ms` }) as CSSProperties;

  return (
    <section
      ref={ref}
      className={`${styles.hero} ${entered ? styles.heroIn : ""}`}
      style={{ minHeight, "--cm-band": band } as CSSProperties}
    >
      <div
        ref={shown.ref}
        className={`${styles.heroArt} ${shown.shown && !reducedMotion ? "" : styles.swayPaused}`}
        style={{ height: band }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ART.hero} alt="" draggable={false} decoding="async" className={styles.heroPicture} />

        <div className={styles.paint}>
          {/* The sparkles' point, over the dome. Only ever drawn where they will burst. */}
          {reducedMotion ? null : (
            <span ref={burstRef} aria-hidden="true" className={styles.burst}>
              {Array.from({ length: BURST }, (_, index) => (
                <span key={index} className={index % 2 === 0 ? styles.sparkGold : styles.sparkBlush} />
              ))}
            </span>
          )}

          {/* Steps one and two: the line, then the names, in the lit doorway. */}
          <div ref={wordsRef} className={styles.doorway}>
            {topImage !== null ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={topImage.src}
                alt={topImage.alt}
                draggable={false}
                decoding="async"
                className={styles.heroLine}
                style={{
                  ...step(0),
                  width: `${Math.min(topImage.width, 64) / 16}rem`,
                  maxWidth: "36%",
                }}
              />
            ) : null}

            {greeting !== null ? (
              <p
                lang={greeting.lang.length > 0 ? greeting.lang : undefined}
                className={`${styles.doorwayLead} ${styles.heroLine}`}
                style={{ ...step(0), ...fonts.heading }}
              >
                {greeting.text}
              </p>
            ) : null}

            <p className={`${styles.doorwayTogether} ${styles.heroLine}`} style={{ ...step(0), ...fonts.body }}>
              {copy.together}
            </p>

            {/*
              One name to a line, with the "&" between: a line of its own each
              way is what keeps two full names from breaking mid-name.
            */}
            <p
              className={`${styles.doorwayNames} ${styles.heroLine}`}
              style={
                {
                  ...step(1),
                  ...fonts.names,
                  lineHeight: scriptLeading(language),
                  "--cm-names": String(namesScale),
                } as CSSProperties
              }
            >
              {names.kind === "pair" ? (
                <>
                  <span>{names.first}</span>
                  <span className={styles.doorwayAnd} style={fonts.heading}>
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
          </div>

          {/* Step three: the date, on the marble threshold. */}
          {page !== null ? (
            <div className={styles.threshold}>
              <span aria-hidden="true" className={`${styles.thresholdRule} ${styles.heroLine}`} style={step(2)} />
              <p className={`${styles.thresholdDate} ${styles.heroLine}`} style={{ ...step(2), ...fonts.heading }}>
                <span className={styles.thresholdWeekday}>
                  {page.weekday}
                  {time !== null ? ` · ${time}` : ""}
                </span>
                <span>
                  {page.day} {page.month} {page.year}
                </span>
              </p>
            </div>
          ) : null}
        </div>

        {/*
          The three hanging lanterns at both top corners, swaying very gently.
          Not in the film or the cover: asked for once the cover lets the card
          go, so the cover's pictures and the film have the line to
          themselves, and faded in as they arrive.
        */}
        {later
          ? (["left", "right"] as const).map((side) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={side}
                src={ART.lanterns}
                alt=""
                aria-hidden="true"
                draggable={false}
                decoding="async"
                ref={(element) => {
                  /* Already in (drawn on the server, where there is no cover, and loaded before this ran). */
                  if (element !== null && element.complete && element.naturalWidth > 0) {
                    setLanternsIn(true);
                  }
                }}
                onLoad={() => setLanternsIn(true)}
                className={`${styles.hangLanterns} ${side === "left" ? styles.hangLeft : styles.hangRight} ${lanternsIn ? styles.hangIn : ""}`}
              />
            ))
          : null}
      </div>
    </section>
  );
}
