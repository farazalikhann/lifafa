"use client";

import type { CSSProperties, ReactElement } from "react";
import { initialOf, initialsOf } from "@/components/invite/covers/initials";
import { cardLanguage } from "@/lib/cardLanguage";
import styles from "@/templates/ai/ai.module.css";
import { COVER_MS, FADE_AT_MS } from "@/templates/ai/coverTiming";
import { aiDesign } from "@/templates/ai/designs";
import AiFrame from "@/templates/ai/Frame";
import { aiFonts, aiVars } from "@/templates/ai/shared";
import type { TemplateCoverProps } from "@/templates/types";

/**
 * The closed card: the design's own art with a round seal in its clear
 * middle, the couple's initials pressed into it, and "Tap to open".
 *
 * One tap: the seal gives way and the cover fades off the same art on the
 * first screen, so the names come up where the seal was. Transform and
 * opacity only, under a second, and nothing moves before the tap. Under
 * reduced motion the shell crossfades the whole cover itself (300ms).
 *
 * The seal is drawn in code: no picture to wait for but the art.
 */
export default function AiCover({
  phase,
  reducedMotion,
  pair,
  title,
  prompt,
  config,
}: TemplateCoverProps): ReactElement {
  const design = aiDesign(config?.templateId);
  const language = cardLanguage(config?.language);
  const fonts = aiFonts(config?.style.fontPairId ?? design.fontPairId);
  const letters = (
    pair !== undefined ? [initialOf(pair[0]), initialOf(pair[1])] : Array.from(initialsOf(title))
  ).filter((letter) => letter.length > 0);
  const opening = phase !== "closed" && !reducedMotion;

  return (
    <div
      aria-hidden="true"
      lang={language}
      className={`${styles.cover} ${opening ? styles.opening : ""}`}
      style={
        {
          ...aiVars(design),
          "--ai-fade-at": `${FADE_AT_MS}ms`,
          "--ai-fade": `${COVER_MS - FADE_AT_MS}ms`,
        } as CSSProperties
      }
    >
      <AiFrame design={design} height="100svh">
        <div className={styles.words}>
          <svg viewBox="0 0 120 120" className={styles.seal}>
            <defs>
              <radialGradient id="ai-seal" cx="36%" cy="30%" r="78%">
                <stop offset="0%" stopColor="var(--ai-seal-a)" />
                <stop offset="52%" stopColor="var(--ai-seal-b)" />
                <stop offset="100%" stopColor="var(--ai-seal-c)" />
              </radialGradient>
            </defs>
            <circle cx="60" cy="60" r="60" fill="url(#ai-seal)" />
            <g fill="none" stroke="var(--ai-seal-ink)">
              <circle cx="60" cy="60" r="53" opacity="0.55" />
              <circle
                cx="60"
                cy="60"
                r="48"
                strokeWidth="2.6"
                strokeDasharray="0.1 6.02"
                strokeLinecap="round"
                opacity="0.7"
              />
            </g>
            {letters.length > 0 ? (
              <text
                x="60"
                y="61"
                textAnchor="middle"
                dominantBaseline="central"
                fill="var(--ai-seal-ink)"
                fontSize={language === "hi" ? 32 : 36}
                style={fonts.heading}
              >
                {/* Apart, so two letters of Devanagari do not read as a word. */}
                {letters.join(" ")}
              </text>
            ) : (
              /* Nobody named yet: a small flower, never a symbol. */
              <g fill="var(--ai-seal-ink)" transform="translate(60 60)">
                {[0, 60, 120, 180, 240, 300].map((turn) => (
                  <ellipse key={turn} cx="0" cy="-15" rx="6" ry="12" transform={`rotate(${turn})`} opacity="0.85" />
                ))}
                <circle r="4.5" fill="var(--ai-seal-a)" />
              </g>
            )}
          </svg>
          <p className={styles.prompt} style={fonts.heading}>
            {prompt}
          </p>
        </div>
      </AiFrame>
    </div>
  );
}
