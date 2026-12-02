"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactElement } from "react";
import GoldFlower from "@/components/invite/covers/GoldFlower";
import { initialOf, initialsOf } from "@/components/invite/covers/initials";
import { cardLanguage } from "@/lib/cardLanguage";
import { ART } from "@/templates/mulmul/art";
import { END_FADE_MS, FALLBACK_MS } from "@/templates/mulmul/coverTiming";
import styles from "@/templates/mulmul/mulmul.module.css";
import { mulmulCopy } from "@/templates/mulmul/shared";
import type { TemplateCoverProps } from "@/templates/types";

/**
 * Mulmul's opening: a sheer blush veil over the invitation, lifted at the
 * guest's first touch.
 *
 * THE SHELL STILL OWNS THE OPEN. The loader, the wait for the veil and the
 * arch, the sound, the music, Skip, the guard against a second open and what
 * a guest who asked for no motion gets are CoverShell's. What is here is the
 * veil and the touch that lifts it; it opens the cover through the shell
 * (`open`), from inside the guest's own gesture, and tells the shell when the
 * film has really ended (`retime`).
 *
 * CLOSED: the veil (the film's first frame) full screen, the couple's
 * initials in a small ivory pill near the top, "Touch to lift the veil" near
 * the foot. The veil breathes, very slightly (scale 1 to 1.006 over 6s), and
 * a soft sheen of light crosses it every few seconds.
 *
 * ANY TOUCH, ANYWHERE ON THE COVER: a tap, a click, a quick swipe. Listened
 * for on the shell's whole layer (pointerdown, and touchstart for an app's
 * browser slow to send pointer events): the touch is taken at once (no
 * scroll, no zoom, the words go, a 10ms tick where the phone allows it) and
 * the opening starts as the finger lifts, the moment a browser counts as a
 * gesture, so the swish, the music and the full screen may start. Skip is
 * the shell's own button and is left alone. One open; later touches do
 * nothing.
 *
 * THE FILM (opening-720.mp4, fetched once the cover is up) plays over the
 * veil, muted and inline, from its first frame, which is the veil, to its
 * last, which is the arch: the card's hero, the same picture in the same
 * frame. The cover then fades onto the hero and the card's words come up.
 * Where the film is not ready, fails or stalls, the veil slides down and out
 * as the arch fades in under it (FALLBACK_MS) instead.
 *
 * Transform and opacity only. Under reduced motion the shell keeps this
 * closed and fades the whole cover onto the card in 300ms; nothing breathes
 * and the prompt says "Tap to open".
 */

/* How long the film may hold still mid-play before the veil is slid away instead. */
const STALL_MS = 1500;
/* How long a tap waits for a film that has not yet enough of itself to play, before the veil is slid away instead. */
const WAIT_FOR_FILM_MS = 700;

/** What on the cover keeps its own tap: any control but the shell's open button, which is the whole screen. */
const CONTROLS = "button, a, input, select, textarea, [role='button']";

type Stage = "rest" | "film" | "fallback";

export default function MulmulCover({
  phase,
  ready,
  reducedMotion,
  pair,
  title,
  headingFont,
  prompt,
  config,
  open,
  retime,
  dismissSkip,
}: TemplateCoverProps): ReactElement {
  const language = cardLanguage(config?.language);
  const copy = mulmulCopy(language);
  const stageRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const sheenRef = useRef<HTMLSpanElement>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [stage, setStage] = useState<Stage>("rest");
  const [filmIn, setFilmIn] = useState<boolean>(false);
  const [ending, setEnding] = useState<boolean>(false);
  /* A finger is down on the cover: the words go at once. */
  const [pressed, setPressed] = useState<boolean>(false);
  const stageNow = useRef<Stage>("rest");
  /* The touch that opens the cover: taken (down), and spent (the open asked for). Refs, so a re-render between the two loses neither. */
  const claimed = useRef<boolean>(false);
  const spent = useRef<boolean>(false);
  /* The tick was felt; a phone that refused it on the first touch is asked again on the lift. */
  const buzzed = useRef<boolean>(false);
  const openRef = useRef(open);
  openRef.current = open;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const timers = useRef<number[]>([]);
  const breath = useRef<Animation | null>(null);
  const sheen = useRef<Animation | null>(null);
  const finished = useRef<boolean>(false);
  const started = useRef<boolean>(false);

  const go = useCallback((next: Stage): void => {
    stageNow.current = next;
    setStage(next);
  }, []);

  const later = useCallback((ms: number, run: () => void): void => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  /* ───── The veil at rest: its breath and the sheen across it. ───── */

  const stopIdle = useCallback((): void => {
    breath.current?.cancel();
    breath.current = null;
    sheen.current?.cancel();
    sheen.current = null;
  }, []);

  useEffect(() => {
    const veil = veilRef.current;
    const light = sheenRef.current;

    if (!ready || reducedMotion || veil === null || light === null || typeof veil.animate !== "function") {
      return;
    }

    breath.current = veil.animate([{ transform: "scale(1)" }, { transform: "scale(1.006)" }], {
      duration: 6000,
      iterations: Infinity,
      direction: "alternate",
      easing: "ease-in-out",
    });
    /* Across in 2.2s, then still for the rest of seven: a soft light, now and then. */
    sheen.current = light.animate(
      [
        { transform: "translate3d(-100%, 0, 0)", opacity: 0, offset: 0 },
        { opacity: 1, offset: 0.08 },
        { opacity: 1, offset: 0.24 },
        { transform: "translate3d(100%, 0, 0)", opacity: 0, offset: 0.32 },
        { transform: "translate3d(100%, 0, 0)", opacity: 0, offset: 1 },
      ],
      {
        duration: 7000,
        iterations: Infinity,
        delay: 1200,
        easing: "ease-in-out",
      },
    );

    return stopIdle;
  }, [ready, reducedMotion, stopIdle]);

  /* No loop runs in a tab nobody is looking at. */
  useEffect(() => {
    const onVisibility = (): void => {
      const hidden = document.visibilityState === "hidden";

      for (const running of [breath.current, sheen.current]) {
        if (running !== null) {
          if (hidden) {
            running.pause();
          } else {
            running.play();
          }
        }
      }
    };

    document.addEventListener("visibilitychange", onVisibility);

    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  /* Every pending step goes with the cover. */
  useEffect(
    () => () => {
      for (const timer of timers.current) {
        window.clearTimeout(timer);
      }
    },
    [],
  );

  /* ───── The end: the film, or the veil slid away in its place, then the fade onto the card. ───── */

  const finish = useCallback((): void => {
    if (finished.current) {
      return;
    }

    finished.current = true;
    /* The card is let go now, under the fade, so its words come up on the arch. */
    retime({ durationMs: END_FADE_MS, revealAt: 0, sound: "keep" });
    dismissSkip();
    setEnding(true);
  }, [retime, dismissSkip]);

  const fallBack = useCallback((): void => {
    if (finished.current || stageNow.current === "fallback") {
      return;
    }

    videoRef.current?.pause();
    setFilmIn(false);
    go("fallback");
    retime({
      durationMs: FALLBACK_MS + END_FADE_MS + 400,
      revealAt: 1,
      sound: "keep",
    });
    later(FALLBACK_MS, finish);
  }, [finish, go, later, retime]);

  const playFilm = useCallback(
    (video: HTMLVideoElement): void => {
      let stall: number | null = null;
      const clearStall = (): void => {
        if (stall !== null) {
          window.clearTimeout(stall);
          stall = null;
        }
      };

      video.addEventListener("playing", () => {
        clearStall();
        setFilmIn(true);
      });
      video.addEventListener("waiting", () => {
        clearStall();
        stall = window.setTimeout(fallBack, STALL_MS);
      });
      video.addEventListener("ended", () => {
        clearStall();
        if (stageNow.current === "film") {
          finish();
        }
      });
      video.addEventListener("error", () => {
        clearStall();
        fallBack();
      });

      go("film");

      try {
        void video.play().catch(fallBack);
      } catch {
        fallBack();
      }
    },
    [fallBack, finish, go],
  );

  /* The open, once the shell has started it (from a touch here, or the keyboard on the shell's button). */
  useEffect(() => {
    if (phase !== "opening" || started.current || reducedMotion) {
      return;
    }

    started.current = true;
    stopIdle();
    const video = videoRef.current;

    if (video === null || video.error !== null) {
      fallBack();
      return;
    }

    if (video.readyState >= 3) {
      playFilm(video);
      return;
    }

    /* Not quite enough of it yet: a moment's grace, then the veil slides away instead. */
    let waited = false;
    const onReady = (): void => {
      if (waited) {
        return;
      }

      waited = true;
      playFilm(video);
    };

    video.addEventListener("canplay", onReady, { once: true });
    later(WAIT_FOR_FILM_MS, () => {
      if (!waited) {
        waited = true;
        video.removeEventListener("canplay", onReady);
        fallBack();
      }
    });
  }, [phase, reducedMotion, fallBack, later, playFilm, stopIdle]);

  /* ───── The touch, anywhere on the cover. ───── */

  useEffect(() => {
    const layer = stageRef.current?.closest<HTMLElement>("[data-phase]") ?? null;

    if (!ready || layer === null) {
      return;
    }

    /* The shell's open button is the whole screen; its first button. Skip is the other. */
    const openButton = layer.querySelector<HTMLButtonElement>(":scope > button");

    /** A touch that is the cover's to take: on the layer, and not on a control with a tap of its own. */
    const ours = (target: EventTarget | null): boolean => {
      if (!(target instanceof Element) || !layer.contains(target)) {
        return false;
      }

      const control = target.closest(CONTROLS);
      return control === null || control === openButton;
    };

    const buzz = (): void => {
      if (buzzed.current || reducedMotion || typeof navigator.vibrate !== "function") {
        return;
      }

      try {
        buzzed.current = navigator.vibrate(10);
      } catch {
        /* Opened without a tick. */
      }
    };

    const begin = (event: Event): void => {
      if (!ours(event.target)) {
        return;
      }

      /* No scroll, no zoom, no second (synthesised) click: whatever the touch was, it is the cover's. */
      if (event.cancelable) {
        event.preventDefault();
      }

      if (claimed.current || spent.current || phaseRef.current !== "closed") {
        return;
      }

      claimed.current = true;
      setPressed(true);
      buzz();
    };

    const release = (): void => {
      if (!claimed.current || spent.current) {
        return;
      }

      spent.current = true;
      buzz();
      openRef.current();
    };

    const previousTouchAction = layer.style.touchAction;
    layer.style.touchAction = "none";
    layer.addEventListener("pointerdown", begin, { passive: false });
    layer.addEventListener("touchstart", begin, { passive: false });
    /* On the window, so a swipe that ends off the cover still opens it. */
    window.addEventListener("pointerup", release);
    window.addEventListener("touchend", release);
    window.addEventListener("pointercancel", release);
    window.addEventListener("touchcancel", release);

    return () => {
      layer.style.touchAction = previousTouchAction;
      layer.removeEventListener("pointerdown", begin);
      layer.removeEventListener("touchstart", begin);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("touchend", release);
      window.removeEventListener("pointercancel", release);
      window.removeEventListener("touchcancel", release);
    };
  }, [ready, reducedMotion]);

  /* ───── Drawing. ───── */

  /* Two letters for two names (Devanagari ones on a Hindi card), or the first two of whatever the card is titled. */
  const initials: readonly string[] =
    pair !== undefined
      ? [initialOf(pair[0]), initialOf(pair[1])]
      : title !== undefined && initialsOf(title).length > 0
        ? [initialsOf(title)]
        : [];
  const touched = pressed || phase !== "closed";
  const fallingBack = stage === "fallback";
  /* The film is asked for once the cover is up, never under reduced motion. */
  const fetchFilm = ready && !reducedMotion;
  const devanagari = /[ऀ-ॿ]/.test(prompt);

  const picture: CSSProperties = {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    maxWidth: "none",
    objectFit: "cover",
    userSelect: "none",
  };

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
      style={{
        opacity: ending ? 0 : undefined,
        transition: ending ? `opacity ${END_FADE_MS}ms ease-in-out` : undefined,
      }}
    >
      <div className={`${styles.coverGround} absolute inset-0`} />

      {/*
        The veil's frame: the screen's height, and as wide as the card's first
        screen, so the film and the arch lie exactly where the hero's arch
        does. Blush either side of it on a wide screen.
      */}
      <div ref={stageRef} className={`${styles.stage} absolute top-0 left-1/2 h-dvh w-full overflow-hidden`}>
        {/* The arch under the veil: what the veil slides off when the film cannot play. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ART.hero} alt="" draggable={false} decoding="async" style={picture} />

        <div
          ref={veilRef}
          className={styles.veil}
          style={{
            opacity: fallingBack ? 0 : 1,
            transform: fallingBack ? "translate3d(0, 22%, 0)" : undefined,
            transition: fallingBack
              ? `transform ${FALLBACK_MS}ms cubic-bezier(0.45, 0.05, 0.35, 1), opacity ${FALLBACK_MS}ms ease-in`
              : undefined,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ART.cover} alt="" draggable={false} fetchPriority="high" style={picture} />
          <span ref={sheenRef} className={styles.sheen} />
        </div>

        {fetchFilm ? (
          <video
            ref={(element) => {
              videoRef.current = element;

              if (element !== null) {
                /* As a property too: the attribute alone does not make every phone treat it as silent. */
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
            style={{
              ...picture,
              opacity: filmIn && !fallingBack ? 1 : 0,
            }}
          />
        ) : null}
      </div>

      {/* The couple's initials, in a small ivory pill near the top. */}
      <div
        className="absolute inset-x-0 flex justify-center"
        style={{
          top: "calc(var(--cover-top-h, 0px) + 4.5dvh)",
          opacity: touched ? 0 : 1,
          transition: "opacity 300ms ease-out",
        }}
      >
        <span className={styles.pill} style={headingFont}>
          {initials.length === 0 ? (
            /* Nobody named yet: a small flower, never a symbol of anybody's faith. */
            <GoldFlower hi="#f3d6c8" body="#c9826b" lo="#8f4f3c" className="w-6" />
          ) : initials.length === 1 ? (
            <span style={{ letterSpacing: "0.14em" }}>{initials[0]}</span>
          ) : (
            <>
              <span>{initials[0]}</span>
              <span aria-hidden="true" className={styles.pillDot} />
              <span>{initials[1]}</span>
            </>
          )}
        </span>
      </div>

      {/* Near the foot, where a thumb already is; clear of Skip at the corner. */}
      <div
        className="absolute inset-x-0 flex justify-center"
        style={{
          bottom: "calc(env(safe-area-inset-bottom, 0px) + 5.5rem)",
          opacity: touched ? 0 : 1,
          transition: "opacity 260ms ease-out",
        }}
      >
        <p
          className={styles.prompt}
          style={{
            ...headingFont,
            letterSpacing: devanagari ? undefined : "0.12em",
            textTransform: devanagari ? undefined : "uppercase",
          }}
        >
          {reducedMotion ? copy.tapToOpen : prompt}
        </p>
      </div>
    </div>
  );
}
