import type { CSSProperties } from "react";
import { resolveCoverNames, type CoverNames } from "@/lib/cardFormat";
import { fontFamilyOf, getFontPair, namesFaceOf, pairRoleVar } from "@/lib/fontPairs";
import type { Theme } from "@/lib/themes";
import type { AiDesign } from "@/templates/ai/designs";
import { nameWidth } from "@/templates/ai/letterWidths";
import type { CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";
import type { OccasionId } from "@/types/occasion";
import type { FontPairId } from "@/types/style";

/** What the AI Collection's parts share: a design's colours as CSS variables, its faces, and the collection's few words of its own. */

/** The design's colours and its clear middle, for ai.module.css. Set on the root of each part. */
export function aiVars(design: AiDesign): CSSProperties {
  const { colours, clear } = design;

  return {
    "--ai-ground": colours.ground,
    "--ai-panel": colours.panel,
    "--ai-ink": colours.ink,
    "--ai-ink-soft": colours.inkSoft,
    "--ai-accent": colours.accent,
    "--ai-on-accent": colours.onAccent,
    "--ai-line": colours.line,
    "--ai-edge-a": colours.edge[0],
    "--ai-edge-b": colours.edge[1],
    "--ai-seal-a": colours.seal[0],
    "--ai-seal-b": colours.seal[1],
    "--ai-seal-c": colours.seal[2],
    "--ai-seal-ink": colours.sealInk,
    "--ai-clear": `${clear.top}% ${clear.right}% ${clear.bottom}% ${clear.left}%`,
  } as CSSProperties;
}

export interface AiFonts {
  /** Which pair these are, for the width of its names face. */
  pair: FontPairId;
  names: CSSProperties;
  heading: CSSProperties;
  body: CSSProperties;
}

export function aiFonts(fontPairId: FontPairId): AiFonts {
  const pair = getFontPair(fontPairId);
  const names = namesFaceOf(pair);

  return {
    pair: fontPairId,
    names: {
      fontFamily: fontFamilyOf(names.variable, names.fallback),
      fontWeight: names.weight,
      letterSpacing: names.tracking,
    },
    heading: {
      fontFamily: fontFamilyOf(pairRoleVar(pair, "heading"), pair.headingFallback),
      fontWeight: pair.headingWeight,
    },
    body: { fontFamily: fontFamilyOf(pairRoleVar(pair, "body"), pair.bodyFallback) },
  };
}

interface AiCopy {
  saveTheDate: string;
  families: string;
  celebrations: string;
  venue: string;
  openMap: string;
  withLove: string;
}

/* TODO(Faraz): verify these Hindi lines with a native reader before a Hindi card uses them. */
const COPY: Readonly<Record<CardLanguage, AiCopy>> = {
  en: {
    saveTheDate: "Save the date",
    families: "Together with our families",
    celebrations: "The celebrations",
    venue: "The venue",
    openMap: "Open in Maps",
    withLove: "With love",
  },
  hi: {
    saveTheDate: "तारीख़ याद रखें",
    families: "परिवार सहित आमंत्रण",
    celebrations: "शुभ कार्यक्रम",
    venue: "समारोह स्थल",
    openMap: "मैप में खोलें",
    withLove: "सप्रेम",
  },
};

export function aiCopy(language: CardLanguage): AiCopy {
  return COPY[language];
}

/** On the closed cover, and what its button is called. */
export const TAP_TO_OPEN: Readonly<Record<CardLanguage, string>> = {
  en: "Tap to open",
  hi: "खोलने के लिए छुइए",
};

/** The names as the cover resolves them, or null where none has been given and none is to be shown. */
export function aiNames(
  draft: EventDraft,
  occasionId: OccasionId,
  language: CardLanguage,
  showPlaceholders: boolean,
): CoverNames | null {
  const names = resolveCoverNames(draft, occasionId, language);

  return names.kind === "line" && names.isPlaceholder && !showPlaceholders ? null : names;
}

/** In ems of the names face: past this a name of two words goes on two lines rather than in small letters. */
const ONE_LINE = 8;

/** A name on one line, or on two, cut where the longer of them is shortest. */
export function nameLines(name: string, pair: FontPairId): readonly string[] {
  const words = name.trim().split(/\s+/);

  if (nameWidth(name, pair) <= ONE_LINE || words.length === 1) {
    return [name];
  }

  const cuts = words.slice(1).map((_, at) => [words.slice(0, at + 1).join(" "), words.slice(at + 1).join(" ")]);
  const longer = (lines: readonly string[]): number => Math.max(...lines.map((line) => nameWidth(line, pair)));

  return cuts.reduce((best, cut) => (longer(cut) < longer(best) ? cut : best));
}

/**
 * One size for every line of the names: as large as `fullRem`, and small
 * enough that the widest line fits across the space they stand in (100cqi is
 * its width; see .clear and .closingNames in ai.module.css).
 */
export function namesSize(lines: readonly string[], pair: FontPairId, fullRem: number): string {
  const widest = Math.max(1, ...lines.map((line) => nameWidth(line, pair)));

  return `min(${fullRem}rem, ${(100 / widest).toFixed(2)}cqi)`;
}

/** Devanagari's marks reach above and below the line. */
export function namesLeading(language: CardLanguage): number {
  return language === "hi" ? 1.5 : 1.15;
}

/**
 * The theme the reply form is drawn in, on the design's own panel. The form
 * sets every colour it has from the theme it is handed; its fields, its rules
 * and its checks are untouched.
 */
export function aiTheme(design: AiDesign): (theme: Theme) => Theme {
  const { colours } = design;

  return (theme) => ({
    ...theme,
    background: colours.panel,
    surface: colours.ground,
    accent: colours.accent,
    textPrimary: colours.ink,
    textMuted: colours.inkSoft,
    roles: {
      heading: colours.ink,
      title: colours.ink,
      detail: colours.inkSoft,
      mark: colours.accent,
      body: colours.inkSoft,
    },
  });
}
