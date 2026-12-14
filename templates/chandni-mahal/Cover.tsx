"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactElement } from "react";
import GoldFlower from "@/components/invite/covers/GoldFlower";
import { initialOf, initialsOf } from "@/components/invite/covers/initials";
import { ART, GATES, STARS, WALL_LANTERNS } from "@/templates/chandni-mahal/art";
import { END_FADE_MS, FALLBACK_MS } from "@/templates/chandni-mahal/coverTiming";
import styles from "@/templates/chandni-mahal/chandni.module.css";
import type { TemplateCoverProps } from "@/templates/types";

/**
 * Chandni Mahal's opening: the palace gates at night, opened at the guest's
 * first touch.
 *
 * THE SHELL STILL OWNS THE OPEN. The loader, the wait for the two pictures,
 * the sound, the music, Skip, the guard against a second open and what a
 * guest who asked for no motion gets are CoverShell's. What is here is the
 * gateway and the touch that opens it; it opens the cover through the shell
 * (`open`), from inside the guest's own gesture, and tells the shell when the
 * film has really ended (`retime`).
 *
 * CLOSED: the gates (the film's first frame) full screen, the couple's
 * initials in a small gold-edged pill near the top, "Tap to open the palace
 * gates" near the foot. The glow of the two wall lanterns breathes softly
 * and a few stars over the dome twinkle (opacity only, paused in a hidden
 * tab).
 *
 * ANY TOUCH, ANYWHERE ON THE COVER: a tap, a click, a quick swipe. Listened
 * for on the shell's whole layer (pointerdown, and touchstart for an app's
 * browser slow to send pointer events): the touch is taken at once (no
 * scroll, no zoom, the words go, a 10ms tick where the phone allows it) and
 * the opening starts as the finger lifts, the moment a browser counts as a
 * gesture, so the chimes, the music and the full screen may start. Skip is
 * the shell's own button and is left alone. One open; later touches do
 * nothing.
 *
 * THE FILM (opening-720.mp4, fetched once the cover is up) plays over the
 * gates, muted and inline, from its first frame, the closed gates, to its
 * last, the open gates with the lit floral arch inside: the card's hero, the
 * same picture in the same frame. The cover then fades onto the hero and the
 * card's words come up. Skip goes straight to the hero.
 *
 * Where the film is not ready, fails or stalls: the two carved leaves, cut
 * out of the cover along their arch (GATES), swing open on their hinges in
 * 3D (FALLBACK_MS) as the rest of the cover crossfades to the open gates
 * under them, then the same fade.
 *
 * Transform and opacity only. Under reduced motion the shell keeps this
 * closed and fades the whole cover onto the card in 300ms; nothing breathes
 * or twinkles, and the film is never fetched.
 */

/* How long the film may hold still mid-play before the gates are swung open instead. */
const STALL_MS = 1500;
/* How long a tap waits for a film that has not yet enough of itself to play, before the gates are swung open instead. */
const WAIT_FOR_FILM_MS = 700;

/** What on the cover keeps its own tap: any control but the shell's open button, which is the whole screen. */
const CONTROLS = "button, a, input, select, textarea, [role='button']";

type Stage = "rest" | "film" | "fallback";

/** A leaf's outline as a clip-path, the right leaf mirrored. */
function leafPath(side: "left" | "right"): string {
  return `polygon(${GATES.leaf
    .map(([x, y]) => `${((side === "left" ? x : 1 - x) * 100).toFixed(2)}% ${(y * 100).toFixed(2)}%`)
    .join(", ")})`;
}

/** The cover less the two leaves: the whole frame with the gates' outline cut out of it (even-odd). */
function surroundPath(): string {
  const { box } = GATES;
  const width = box.right - box.left;
  const height = box.bottom - box.top;
  const point = (x: number, y: number): string =>
    `${((box.left + x * width) * 100).toFixed(2)}% ${((box.top + y * height) * 100).toFixed(2)}%`;
  /*
    Round the left leaf from its foot, then the right leaf's mirror back
    down, and along the threshold to the left foot again: a closed hole,
    reached from the corner and left along the same line, which cancels.
  */
  const left = GATES.leaf.slice(0, -1).map(([x, y]) => point(x * 0.5, y));
  const right = [...GATES.leaf]
    .slice(0, -1)
    .reverse()
    .map(([x, y]) => point(1 - x * 0.5, y));

  return `polygon(evenodd, 0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%, ${[...left, ...right, left[0]].join(", ")})`;
}

const LEFT_LEAF = leafPath("left");
const RIGHT_LEAF = leafPath("right");
const SURROUND = surroundPath();

export default function ChandniMahalCover({
  phase,
  ready,
  reducedMotion,
  pair,
  title,
  headingFont,
  prompt,
  open,
  retime,
  dismissSkip,
}: TemplateCoverProps): ReactElement {
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [stage, setStage] = useState<Stage>("rest");
  const [filmIn, setFilmIn] = useState<boolean>(false);
  const [ending, setEnding] = useState<boolean>(false);
  /* A finger is down on the cover: the words go at once. */
  const [pressed, setPressed] = useState<boolean>(false);
  /* A tab nobody is looking at: the lanterns and the stars hold still. */
  const [hidden, setHidden] = useState<boolean>(false);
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
  const finished = useRef<boolean>(false);
  const started = useRef<boolean>(false);

  const go = useCallback((next: Stage): void => {
    stageNow.current = next;
    setStage(next);
  }, []);

  const later = useCallback((ms: number, run: () => void): void => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  /* No loop runs in a tab nobody is looking at. */
  useEffect(() => {
    const onVisibility = (): void => setHidden(document.visibilityState === "hidden");

    onVisibility();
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

  /* ───── The end: the film, or the gates swung open in its place, then the fade onto the card. ───── */

  const finish = useCallback((): void => {
    if (finished.current) {
      return;
    }

    finished.current = true;
    /* The card is let go now, under the fade, so its words come up in the doorway. */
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
    const video = videoRef.current;

    if (video === null || video.error !== null) {
      fallBack();
      return;
    }

    if (video.readyState >= 3) {
      playFilm(video);
      return;
    }

    /* Not quite enough of it yet: a moment's grace, then the gates swing open instead. */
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
  }, [phase, reducedMotion, fallBack, later, playFilm]);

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
  const swinging = stage === "fallback";
  /* The film is asked for once the cover is up, never under reduced motion. */
  const fetchFilm = ready && !reducedMotion;
  /* The lanterns breathe and the stars twinkle only while the closed cover is being looked at. */
  const idle = ready && !reducedMotion && phase === "closed" && !hidden;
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
        The gateway's frame: the screen's height (under a strip pinned over
        the top, a sample's or a host's preview), and as wide as the card's
        first screen, so the film and the open gates lie exactly where the
        hero's do. The night either side of it on a wide screen.
      */}
      <div ref={stageRef} className={`${styles.stage} absolute left-1/2 w-full overflow-hidden`}>
        {/* The open gates under the closed ones: what the leaves swing open onto when the film cannot play. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ART.hero} alt="" draggable={false} decoding="async" style={picture} />

        {/* The picture as it is drawn (object-fit: cover), so places on it are shares of the picture. */}
        <div className={`${styles.paint} ${swinging ? styles.gatesSwing : ""} ${idle ? "" : styles.idlePaused}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ART.cover}
            alt=""
            draggable={false}
            fetchPriority="high"
            className={styles.paintPicture}
            style={swinging ? { clipPath: SURROUND } : undefined}
          />

          {/* The wall lanterns' glow, breathing. */}
          {reducedMotion
            ? null
            : WALL_LANTERNS.map((lantern, index) => (
                <span
                  key={`l${index}`}
                  className={styles.lanternGlow}
                  style={{ left: `${lantern.x * 100}%`, top: `${lantern.y * 100}%`, animationDelay: `${index * -1.7}s` }}
                />
              ))}

          {/* A few stars over the dome, twinkling. */}
          {reducedMotion
            ? null
            : STARS.map((star, index) => (
                <span
                  key={`s${index}`}
                  className={styles.star}
                  style={
                    {
                      left: `${star.x * 100}%`,
                      top: `${star.y * 100}%`,
                      "--cm-star": String(star.size),
                      animationDelay: `${star.delay}s`,
                    } as CSSProperties
                  }
                />
              ))}

          {/*
            The two leaves, cut out of the same picture along the gates' arch
            and laid exactly over it: unseen until they swing.
          */}
          <div className={styles.gates}>
            <div className={`${styles.leaf} ${styles.leafLeft}`} style={{ clipPath: LEFT_LEAF }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ART.cover} alt="" draggable={false} className={styles.leafPicture} />
            </div>
            <div className={`${styles.leaf} ${styles.leafRight}`} style={{ clipPath: RIGHT_LEAF }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ART.cover} alt="" draggable={false} className={styles.leafPicture} />
            </div>
          </div>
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
              opacity: filmIn && !swinging ? 1 : 0,
            }}
          />
        ) : null}
      </div>

      {/* The couple's initials, in a small gold-edged pill near the top. */}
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
            <GoldFlower hi="#f3c27a" body="#d8b26a" lo="#8a6420" className="w-6" />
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
          {prompt}
        </p>
      </div>
    </div>
  );
}
