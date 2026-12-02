"use client";

import { useCallback, useEffect, useRef, useState, type ReactElement } from "react";
import { createPortal } from "react-dom";
import GoldFlower from "@/components/invite/covers/GoldFlower";
import { initialOf, initialsOf } from "@/components/invite/covers/initials";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { formatWhen, resolveCoverNames } from "@/lib/cardFormat";
import { cardCopy, cardLanguage } from "@/lib/cardLanguage";
import { playCoverSound, preloadCoverSound, stopCoverSound } from "@/lib/coverSound";
import { ART } from "@/templates/mulmul/art";
import { END_FADE_MS } from "@/templates/mulmul/coverTiming";
import styles from "@/templates/mulmul/mulmul.module.css";
import { mulmulCopy, mulmulFonts, scriptLeading } from "@/templates/mulmul/shared";
import { useEnter } from "@/templates/mulmul/useEnter";
import type { CardConfig } from "@/types/card";
import type { EventDraft } from "@/types/event";

/* Under reduced motion: the veil held a moment, then the 300ms crossfade the cover itself would give. */
const STILL_HOLD_MS = 700;
const STILL_FADE_MS = 300;
/* The longest the film may take to start before the replay gives up and simply closes. */
const START_LIMIT_MS = 4000;

/**
 * The opening, played again: the veil over the whole screen, the film from
 * it to the arch, and a fade onto the card's own arch, which the page has
 * been scrolled back to under it. Its own layer, over everything, put on
 * <body> so nothing the card is inside can hold it. Skip (or a film that
 * will not play) closes it at once.
 *
 * Under reduced motion: the veil, a moment, and a 300ms crossfade onto the
 * arch. No sound then; the swish otherwise, as on the cover.
 */
function Replay({ onDone, skipLabel }: { onDone: () => void; skipLabel: string }): ReactElement {
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [filmIn, setFilmIn] = useState<boolean>(false);
  const [leaving, setLeaving] = useState<boolean>(false);
  const done = useRef<boolean>(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const leave = useCallback(
    (fadeMs: number): void => {
      if (done.current) {
        return;
      }

      done.current = true;
      setLeaving(true);
      window.setTimeout(onDone, fadeMs);
    },
    [onDone],
  );

  useEffect(() => {
    /* The arch is at the top of the page: the layer fades onto it. */
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });

    if (reducedMotion) {
      const timer = window.setTimeout(() => leave(STILL_FADE_MS), STILL_HOLD_MS);
      return () => window.clearTimeout(timer);
    }

    const video = videoRef.current;

    if (video === null) {
      leave(0);
      return;
    }

    const giveUp = window.setTimeout(() => leave(END_FADE_MS), START_LIMIT_MS);
    const onPlaying = (): void => {
      window.clearTimeout(giveUp);
      setFilmIn(true);
    };
    const onEnded = (): void => leave(END_FADE_MS);
    const onError = (): void => leave(END_FADE_MS);

    video.addEventListener("playing", onPlaying);
    video.addEventListener("ended", onEnded);
    video.addEventListener("error", onError);
    void video.play().catch(onError);

    return () => {
      window.clearTimeout(giveUp);
      video.removeEventListener("playing", onPlaying);
      video.removeEventListener("ended", onEnded);
      video.removeEventListener("error", onError);
    };
  }, [leave, reducedMotion]);

  useEffect(() => () => stopCoverSound(), []);

  return (
    <div
      className={`${styles.palette} ${styles.replay}`}
      style={{
        opacity: leaving ? 0 : 1,
        transitionDuration: `${reducedMotion ? STILL_FADE_MS : END_FADE_MS}ms`,
      }}
    >
      <div aria-hidden="true" className={styles.replayStage}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ART.cover} alt="" draggable={false} />
        {reducedMotion ? null : (
          <video
            ref={(element) => {
              videoRef.current = element;

              if (element !== null) {
                element.muted = true;
                element.defaultMuted = true;
              }
            }}
            src={ART.film}
            poster={ART.cover}
            muted
            playsInline
            preload="auto"
            disablePictureInPicture
            disableRemotePlayback
            style={{ opacity: filmIn ? 1 : 0 }}
          />
        )}
      </div>
      <button type="button" className={styles.replaySkip} onClick={() => leave(0)}>
        {skipLabel}
      </button>
    </div>
  );
}

/**
 * The card's last words: the couple's initials in an embroidered wreath, a
 * garland, "We can't wait to celebrate with you", their names and the date,
 * and "Watch the opening again", which plays the veil lifting once more.
 *
 * On the guest's page this follows the reply form; in a preview, which has
 * no form, it ends the card. It sets its own type from the card's font pair,
 * since on the guest's page it is drawn outside the card. A corner spray on
 * its top left, one of the card's three.
 */
export default function MulmulClosing({ draft, config }: { draft: EventDraft; config: CardConfig }): ReactElement {
  const { ref, entered } = useEnter<HTMLElement>();
  const [replaying, setReplaying] = useState<boolean>(false);
  const language = cardLanguage(config.language);
  const fonts = mulmulFonts(config.style.fontPairId);
  const copy = mulmulCopy(language);
  const names = resolveCoverNames(draft, config.occasionId, language);
  const named = names.kind === "pair" || !names.isPlaceholder;
  const when = formatWhen(draft.eventDate, "", language);
  const initials: readonly string[] = !named
    ? []
    : names.kind === "pair"
      ? [initialOf(names.first), initialOf(names.second)]
      : [initialsOf(names.text)];

  /* The swish from inside the tap itself, where the browser lets a sound start. */
  const replay = (): void => {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      preloadCoverSound("mulmul");
      playCoverSound("mulmul");
    }

    setReplaying(true);
  };

  return (
    <section
      ref={ref}
      lang={language}
      className={`${styles.palette} ${styles.section} ${styles.closing} ${entered ? styles.revealIn : ""}`}
      style={{ color: "#5b3a33" }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={ART.corner}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        draggable={false}
        className={`${styles.corner} ${styles.cornerTopLeft}`}
      />

      <div className={`${styles.reveal} ${styles.ring}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ART.ring} alt="" aria-hidden="true" loading="lazy" decoding="async" draggable={false} />
        {initials.length === 0 ? (
          <GoldFlower hi="#f3d6c8" body="#c9826b" lo="#8f4f3c" className="relative w-[30%]" />
        ) : (
          <span className={styles.ringInitials} style={{ ...fonts.names, lineHeight: scriptLeading(language) }}>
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

      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={ART.garland}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        draggable={false}
        className={`${styles.reveal} ${styles.closingGarland}`}
        style={{ transitionDelay: "120ms" }}
      />

      <p className={`${styles.reveal} ${styles.closingLine}`} style={{ ...fonts.body, transitionDelay: "200ms" }}>
        {copy.celebrate}
      </p>

      {named ? (
        <p
          className={`${styles.reveal} ${styles.closingNames}`}
          style={{
            ...fonts.names,
            lineHeight: scriptLeading(language),
            transitionDelay: "280ms",
          }}
        >
          {names.kind === "pair" ? (
            <>
              <span>{names.first}</span>
              <span className={styles.archAnd} style={fonts.heading}>
                &amp;
              </span>
              <span>{names.second}</span>
            </>
          ) : (
            names.text
          )}
        </p>
      ) : null}

      {when !== null ? (
        <p className={`${styles.reveal} ${styles.closingDate}`} style={{ ...fonts.heading, transitionDelay: "340ms" }}>
          {when}
        </p>
      ) : null}

      <button
        type="button"
        className={`${styles.reveal} ${styles.ghost} mt-2`}
        style={{ ...fonts.heading, transitionDelay: "400ms" }}
        onClick={replay}
      >
        {copy.watchAgain}
      </button>

      {replaying
        ? createPortal(
            <Replay onDone={() => setReplaying(false)} skipLabel={cardCopy(language).coverSkip} />,
            document.body,
          )
        : null}
    </section>
  );
}
