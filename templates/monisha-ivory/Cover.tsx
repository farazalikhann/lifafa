"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactElement } from "react";
import { initialOf, initialsOf } from "@/components/invite/covers/initials";
import { resolveCoverNames } from "@/lib/cardFormat";
import { cardLanguage } from "@/lib/cardLanguage";
import {
  SEAL_FADE_MS,
  SEAL_HOLD_MS,
  UNTIE_FADE_AT_MS,
  UNTIE_MS,
} from "@/templates/monisha-ivory/coverTiming";
import styles from "@/templates/monisha-ivory/ivory.module.css";
import { FallingPetals, PetalBurst, useTabHidden } from "@/templates/monisha-ivory/Petals";
import {
  celebrationDates,
  ivoryCopy,
  ivoryFonts,
  nameSize,
  scriptLeading,
  venueLine,
} from "@/templates/monisha-ivory/shared";
import type { TemplateCoverProps } from "@/templates/types";

/**
 * Monisha Ivory's opening: a red wax seal with the couple's initials, then a
 * pink ribbon tied across an ivory arch.
 *
 * TWO TAPS, ONE OPEN. The shell opens a cover on the first click of its
 * button, which is the whole screen. Here the first click is taken before it
 * reaches the button and breaks the seal, with nothing asked of the shell;
 * the second is let through, so the screen, the sound and the music are still
 * asked for inside the guest's own gesture, by the shell, as on every other
 * cover. A click while the seal is breaking does nothing. Enter on the button
 * is a click too, so a keyboard opens it the same way. Skip is the shell's
 * and is left alone.
 *
 * A PULL COUNTS: a drag on the ribbon (or the seal) that ends as a swipe, and
 * so never becomes a click, does what a tap there does.
 *
 * Transform and opacity only. Under reduced motion each of the two steps is a
 * 300ms crossfade and there are no petals; the shell fades the second itself.
 */

type Stage = "seal" | "breaking" | "ribbon";

/* A finger that has moved this far was pulling, not tapping. */
const PULL_PX = 15;
const REDUCED_FADE_MS = 300;

export default function MonishaIvoryCover({
  phase,
  reducedMotion,
  pair,
  title,
  prompt,
  draft,
  config,
  open,
}: TemplateCoverProps): ReactElement {
  const language = cardLanguage(config?.language);
  const copy = ivoryCopy(language);
  const fonts = ivoryFonts(config?.style.fontPairId ?? "royal");
  const hidden = useTabHidden();
  const rootRef = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<Stage>("seal");
  const stageNow = useRef<Stage>("seal");
  const timers = useRef<number[]>([]);
  const openRef = useRef(open);
  openRef.current = open;

  const go = useCallback((next: Stage): void => {
    stageNow.current = next;
    setStage(next);
  }, []);

  const breakSeal = useCallback((): void => {
    if (stageNow.current !== "seal") {
      return;
    }

    go("breaking");

    if (!reducedMotion && typeof navigator.vibrate === "function") {
      try {
        navigator.vibrate(10);
      } catch {
        /* Broken without a tick. */
      }
    }

    timers.current.push(
      window.setTimeout(() => go("ribbon"), reducedMotion ? REDUCED_FADE_MS : SEAL_HOLD_MS + SEAL_FADE_MS),
    );
  }, [go, reducedMotion]);

  useEffect(() => {
    const pending = timers.current;

    return () => pending.forEach((timer) => window.clearTimeout(timer));
  }, []);

  /* The first tap, taken on its way down to the shell's button; and the pulls. */
  useEffect(() => {
    const layer = rootRef.current?.closest<HTMLElement>("[data-phase]") ?? null;
    /* The shell's open button is the whole screen; its first button. Skip is the other. */
    const button = layer?.querySelector<HTMLButtonElement>(":scope > button") ?? null;

    if (layer === null || button === null) {
      return;
    }

    let from: { x: number; y: number } | null = null;

    const onClick = (event: MouseEvent): void => {
      if (!(event.target instanceof Node) || !button.contains(event.target) || stageNow.current === "ribbon") {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      breakSeal();
    };

    const onDown = (event: PointerEvent): void => {
      from =
        event.target instanceof Node && button.contains(event.target)
          ? { x: event.clientX, y: event.clientY }
          : null;
    };

    const onUp = (event: PointerEvent): void => {
      const start = from;
      from = null;

      if (start === null || Math.hypot(event.clientX - start.x, event.clientY - start.y) < PULL_PX) {
        return;
      }

      if (stageNow.current === "ribbon") {
        openRef.current();
      } else {
        breakSeal();
      }
    };

    const touchAction = button.style.touchAction;
    button.style.touchAction = "none";
    layer.addEventListener("click", onClick, true);
    layer.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);

    return () => {
      button.style.touchAction = touchAction;
      layer.removeEventListener("click", onClick, true);
      layer.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
    };
  }, [breakSeal]);

  const names = draft !== undefined ? resolveCoverNames(draft, config?.occasionId ?? "wedding", language) : null;
  const dates = draft !== undefined ? celebrationDates(draft, language) : null;
  const venue = draft !== undefined ? venueLine(draft.venueName, draft.venueAddress) : "";
  /* Two letters for two names, as on a pressed seal, or the first two of whatever the card is titled. */
  const initials =
    pair !== undefined
      ? /* Apart in Hindi, where two letters side by side read as a word. */
        [initialOf(pair[0]), initialOf(pair[1])].join(language === "hi" ? " " : "")
      : title !== undefined
        ? initialsOf(title)
        : "";
  const untying = phase !== "closed" && !reducedMotion;
  const sealGone = stage === "ribbon";
  const breaking = stage === "breaking";

  return (
    <>
      {/* The button keeps the seal's words for its name; the ribbon is said as it appears. */}
      <p className="sr-only" aria-live="polite">
        {sealGone ? copy.untie : ""}
      </p>

      <div
        ref={rootRef}
        aria-hidden="true"
        lang={language}
        className={`${styles.cover} ${untying ? styles.untying : ""} ${hidden ? styles.petalsPaused : ""}`}
        style={{ "--mi-fade-at": `${UNTIE_FADE_AT_MS}ms`, "--mi-fade": `${UNTIE_MS - UNTIE_FADE_AT_MS}ms` } as CSSProperties}
      >
        {/* ───── The ribbon, under the seal from the start, so there is never an empty frame between them. ───── */}
        <div className={styles.ribbonStage}>
          <div className={styles.ribbonFrame}>
            <svg viewBox="0 0 400 760" preserveAspectRatio="none" className={styles.ribbonArch}>
              <rect x="12" y="12" width="376" height="736" rx="22" fill="none" stroke="#C59B43" strokeWidth="1.5" />
              <path
                d="M32,730 L32,165 C32,80 120,42 200,42 C280,42 368,80 368,165 L368,730 Z"
                fill="#FDFBF7"
                stroke="#A81C24"
                strokeWidth="2.5"
              />
              <path
                d="M42,720 L42,170 C42,95 125,56 200,56 C275,56 358,95 358,170 L358,720 Z"
                fill="none"
                stroke="#C59B43"
                strokeWidth="1.2"
                strokeDasharray="4 3"
              />
              <g transform="translate(200, 42)" fill="#A81C24">
                <path d="M0,-24 C10,-10 14,4 0,14 C-14,4 -10,-10 0,-24 Z" />
                <path d="M-20,-12 C-8,-8 -3,4 -7,14 C-19,10 -24,0 -20,-12 Z" fill="#C59B43" />
                <path d="M20,-12 C8,-8 3,4 7,14 C19,10 24,0 20,-12 Z" fill="#C59B43" />
              </g>
            </svg>

            {stage === "seal" || reducedMotion ? null : (
              <div className={styles.coverPetals}>
                <PetalBurst count={12} />
                <FallingPetals count={12} />
              </div>
            )}
          </div>

          <span className={`${styles.ribbonBand} ${styles.ribbonLeft}`} />
          <span className={`${styles.ribbonBand} ${styles.ribbonRight}`} />

          <div className={styles.bow}>
            <svg viewBox="0 0 340 280" className="h-full w-full">
              <defs>
                <linearGradient id="mi-loop-l" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FCE4E4" />
                  <stop offset="50%" stopColor="#F1B3B7" />
                  <stop offset="100%" stopColor="#D47E84" />
                </linearGradient>
                <linearGradient id="mi-loop-r" x1="100%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#FCE4E4" />
                  <stop offset="50%" stopColor="#F1B3B7" />
                  <stop offset="100%" stopColor="#D47E84" />
                </linearGradient>
                <linearGradient id="mi-tail" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#E79A9F" />
                  <stop offset="50%" stopColor="#FAD4D6" />
                  <stop offset="100%" stopColor="#D67F85" />
                </linearGradient>
              </defs>
              <path d="M155,130 C135,175 112,215 96,258 L124,244 L142,264 C154,218 164,175 170,135 Z" fill="url(#mi-tail)" stroke="#C97379" />
              <path d="M185,130 C205,175 228,215 244,258 L216,244 L198,264 C186,218 176,175 170,135 Z" fill="url(#mi-tail)" stroke="#C97379" />
              <path d="M162,122 C115,65 32,68 34,122 C36,174 115,172 162,132 Z" fill="url(#mi-loop-l)" stroke="#C97379" strokeWidth="1.2" />
              <path d="M154,124 C118,92 65,96 66,122 C67,148 118,148 154,128 Z" fill="#C97379" opacity="0.28" />
              <path d="M178,122 C225,65 308,68 306,122 C304,174 225,172 178,132 Z" fill="url(#mi-loop-r)" stroke="#C97379" strokeWidth="1.2" />
              <path d="M186,124 C222,92 275,96 274,122 C273,148 222,148 186,128 Z" fill="#C97379" opacity="0.28" />
              <rect x="152" y="104" width="36" height="46" rx="12" fill="url(#mi-loop-l)" stroke="#C46B72" strokeWidth="1.2" />
            </svg>
          </div>

          <div className={styles.ribbonWords}>
            <p className={styles.coverScript} style={{ ...fonts.names, lineHeight: scriptLeading(language) }}>
              {copy.untie}
            </p>
            <p className={`${styles.coverPrompt} ${styles.softPulse}`} style={fonts.label}>
              {copy.untieHint}
            </p>
          </div>
        </div>

        {/* ───── The seal. ───── */}
        {sealGone ? null : (
          <div
            className={`${styles.sealStage} ${breaking ? styles.sealBreaking : ""}`}
            style={
              {
                "--mi-seal-hold": `${reducedMotion ? 0 : SEAL_HOLD_MS}ms`,
                "--mi-seal-fade": `${reducedMotion ? REDUCED_FADE_MS : SEAL_FADE_MS}ms`,
              } as CSSProperties
            }
          >
            <div className={styles.sealHead}>
              <p className={styles.coverKicker} style={fonts.label}>
                {copy.shubhVivah}
              </p>
              {names !== null && names.kind === "pair" ? (
                <p className={styles.coverNames} style={{ ...fonts.names, lineHeight: scriptLeading(language) + 0.1 }}>
                  <span style={{ fontSize: nameSize(names.first, 48) }}>
                    {names.first} {names.joiner}
                  </span>
                  <span style={{ fontSize: nameSize(names.second, 48) }}>{names.second}</span>
                </p>
              ) : title !== undefined ? (
                <p className={styles.coverNames} style={{ ...fonts.names, lineHeight: scriptLeading(language) + 0.1 }}>
                  <span style={{ fontSize: nameSize(title, 48) }}>{title}</span>
                </p>
              ) : null}
              {dates !== null ? (
                <p className={styles.coverDates} style={fonts.label}>
                  {dates.full}
                </p>
              ) : null}
            </div>

            <div className={styles.sealMiddle}>
              <div className={styles.seal}>
                <div className={styles.sealWax}>
                  <div className={styles.sealRing}>
                    {initials.length > 0 ? (
                      <span className={styles.sealInitials} style={{ ...fonts.heading, fontWeight: 700 }}>
                        {initials}
                      </span>
                    ) : (
                      /* Nobody named yet: a small flower, never a symbol. */
                      <svg viewBox="0 0 120 60" width="56" aria-hidden="true">
                        <path d="M60,6 C68,22 74,36 60,48 C46,36 52,22 60,6 Z M40,16 C52,22 56,36 48,48 C34,42 32,28 40,16 Z M80,16 C68,22 64,36 72,48 C86,42 88,28 80,16 Z" fill="#D4AF37" />
                      </svg>
                    )}
                  </div>
                </div>
              </div>
              <p className={styles.coverScript} style={{ ...fonts.names, marginTop: "1.5rem", lineHeight: scriptLeading(language) }}>
                {copy.youreInvited}
              </p>
              <p className={`${styles.coverPrompt} ${styles.softPulse}`} style={fonts.label}>
                {prompt}
              </p>
            </div>

            <p className={styles.sealFoot} style={fonts.italic}>
              {venue}
            </p>
          </div>
        )}
      </div>
    </>
  );
}
