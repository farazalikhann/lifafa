"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactElement } from "react";
import { createPortal } from "react-dom";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { formatWhen } from "@/lib/cardFormat";
import { cardCopy, cardLanguage } from "@/lib/cardLanguage";
import { playCoverSound, preloadCoverSound, stopCoverSound } from "@/lib/coverSound";
import { ART, CLOSING } from "@/templates/chandni-mahal/art";
import { END_FADE_MS } from "@/templates/chandni-mahal/coverTiming";
import styles from "@/templates/chandni-mahal/chandni.module.css";
import { namedCouple } from "@/templates/chandni-mahal/sections";
import { chandniCopy, chandniFonts, scriptLeading } from "@/templates/chandni-mahal/shared";
import { useEnter } from "@/templates/chandni-mahal/useEnter";
import { useLater } from "@/templates/chandni-mahal/useLater";
import type { CardConfig } from "@/types/card";
import type { EventDraft } from "@/types/event";

/* Under reduced motion: the gates held a moment, then the 300ms crossfade the cover itself would give. */
const STILL_HOLD_MS = 700;
const STILL_FADE_MS = 300;
/* The longest the film may take to start before the replay gives up and simply closes. */
const START_LIMIT_MS = 4000;

/**
 * The opening, played again: the closed gates over the whole screen, the
 * film from them to the open gates, and a fade onto the card's own hero,
 * which the page has been scrolled back to under it. Its own layer, over
 * everything, put on <body> so nothing the card is inside can hold it. Skip
 * (or a film that will not play) closes it at once.
 *
 * Under reduced motion: the gates, a moment, and a 300ms crossfade onto the
 * hero. No sound then; the chimes otherwise, as on the cover.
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
    /* The hero is at the top of the page: the layer fades onto it. */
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
      className={styles.replay}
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
 * The card's last words, on the night over the palace and its fireworks:
 * "We can't wait to celebrate with you", the couple's names in script, the
 * date, and "Watch the opening again", which plays the gates opening once
 * more. Under them the palace with fireworks over it (closing.webp), where,
 * as it comes on screen, one more firework blooms once in the calm sky
 * between the bursts (the fireworks cut-out: scale and opacity, once; there
 * and still under reduced motion).
 *
 * On the guest's page this follows the reply form; in a preview, which has
 * no form, it ends the card. It sets its own type from the card's font pair,
 * since on the guest's page it is drawn outside the card.
 */
export default function ChandniMahalClosing({ draft, config }: { draft: EventDraft; config: CardConfig }): ReactElement {
  const { ref, entered } = useEnter<HTMLElement>();
  const later = useLater();
  const [replaying, setReplaying] = useState<boolean>(false);
  const language = cardLanguage(config.language);
  const fonts = chandniFonts(config.style.fontPairId);
  const copy = chandniCopy(language);
  const names = namedCouple(draft, config, language);
  const when = formatWhen(draft.eventDate, "", language);

  /* The chimes from inside the tap itself, where the browser lets a sound start. */
  const replay = (): void => {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      preloadCoverSound("chandni-mahal");
      playCoverSound("chandni-mahal");
    }

    setReplaying(true);
  };

  const bloom: CSSProperties = {
    left: `${CLOSING.bloom.left * 100}%`,
    top: `${CLOSING.bloom.top * 100}%`,
    width: `${CLOSING.bloom.width * 100}%`,
  };

  return (
    <section
      ref={ref}
      lang={language}
      className={`${styles.palette} ${styles.closing} ${entered ? styles.revealIn : ""}`}
    >
      <div className={styles.closingWords}>
        <p className={`${styles.reveal} ${styles.closingLine}`} style={fonts.body}>
          {copy.celebrate}
        </p>

        {names !== null ? (
          <p
            className={`${styles.reveal} ${styles.closingNames}`}
            style={{ ...fonts.names, lineHeight: scriptLeading(language), transitionDelay: "120ms" }}
          >
            {names.kind === "pair" ? (
              <>
                <span>{names.first}</span>
                <span className={styles.closingAnd} style={fonts.heading}>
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
          <p className={`${styles.reveal} ${styles.closingDate}`} style={{ ...fonts.heading, transitionDelay: "200ms" }}>
            {when}
          </p>
        ) : null}

        <button
          type="button"
          className={`${styles.reveal} ${styles.ghost} mt-3`}
          style={{ ...fonts.heading, transitionDelay: "280ms" }}
          onClick={replay}
        >
          {copy.watchAgain}
        </button>
      </div>

      <div className={`${styles.reveal} ${styles.closingArt}`} style={{ transitionDelay: "200ms" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={later ? ART.closing : undefined}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          draggable={false}
          className={styles.closingPicture}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={later ? ART.fireworks : undefined}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          draggable={false}
          className={styles.closingBloom}
          style={bloom}
        />
      </div>

      {replaying
        ? createPortal(
            <Replay onDone={() => setReplaying(false)} skipLabel={cardCopy(language).coverSkip} />,
            document.body,
          )
        : null}
    </section>
  );
}
