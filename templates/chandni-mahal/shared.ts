import type { CSSProperties } from "react";
import { fontFamilyOf, getFontPair, namesFaceOf, pairRoleVar } from "@/lib/fontPairs";
import type { Theme } from "@/lib/themes";
import type { CardLanguage } from "@/types/card";
import type { FontPairId } from "@/types/style";

/**
 * What Chandni Mahal's parts share: its night colours, its three faces, its
 * words in English and Hindi, and the theme its reply form is set in.
 */

/* The night sky: the page under everything, and what the loader stands on. */
export const MIDNIGHT = "#141130";
/* A shade lighter: panels on the night. */
export const INDIGO = "#1F1A44";
/* Deep plum: every word set on something pale (the doorway, the jharokha, the reply card). 11.9:1 on ivory. */
export const PLUM = "#3A2546";
/* Brass and gold: headings and hairlines on the night (8.8:1 on midnight), never words on ivory. */
export const GOLD = "#D8B26A";
/* Gold deep enough to read on ivory: 5.6:1. */
export const GOLD_DEEP = "#7A5A1E";
/* Candle light: glows and sparkles. */
export const CANDLE = "#F3C27A";
/* Blush: the roses, and half the sparkles. */
export const BLUSH = "#E9B9B0";
/* Ivory: every word on the night (16:1 on midnight), and the reply card's paper. */
export const IVORY = "#FBF3E6";
/* Quieter lines on the night: 11:1 on midnight. */
export const IVORY_SOFT = "#D9CDBE";

export interface ChandniFonts {
  /** The couple's names and the functions' names: the pair's script face. */
  names: CSSProperties;
  /** Headings, the date and the "&": the pair's serif. */
  heading: CSSProperties;
  /** Sentences: the pair's text face. */
  body: CSSProperties;
}

/** The three faces of the card's font pair, each with its Devanagari face behind it. */
export function chandniFonts(fontPairId: FontPairId): ChandniFonts {
  const pair = getFontPair(fontPairId);
  const namesFace = namesFaceOf(pair);

  return {
    names: {
      fontFamily: fontFamilyOf(namesFace.variable, namesFace.fallback),
      fontWeight: namesFace.weight,
      letterSpacing: namesFace.tracking,
    },
    heading: {
      fontFamily: fontFamilyOf(pairRoleVar(pair, "heading"), pair.headingFallback),
      fontWeight: pair.headingWeight,
    },
    body: {
      fontFamily: fontFamilyOf(pairRoleVar(pair, "body"), pair.bodyFallback),
    },
  };
}

interface ChandniCopy {
  /** Under the lantern while the card loads. */
  loading: string;
  /** Near the foot of the cover: what a guest does to it. */
  openGates: string;
  /** In the doorway, over the names. */
  together: string;
  /** Under the date: how long is left. */
  daysToGo: (days: number) => string;
  /** On the day itself. */
  today: string;
  /** Over the parents' names. */
  families: string;
  /** In the jharokha, under the note. */
  withLove: string;
  /** Over the lake palace. */
  venue: string;
  /** Under the venue, and under a function held somewhere of its own. */
  openInMaps: string;
  previous: string;
  next: string;
  /** "2 of 4", under the arches. */
  ofCount: (index: number, count: number) => string;
  /** Over the dress code, where the host gave their section no heading. */
  dressCode: string;
  /** The closing's line over the names. */
  celebrate: string;
  /** The closing's button. */
  watchAgain: string;
}

/* TODO(Faraz): verify these Hindi lines with a native reader before launch. */
const COPY: Readonly<Record<CardLanguage, ChandniCopy>> = {
  en: {
    loading: "Your invitation is on its way",
    openGates: "Tap to open the palace gates",
    together: "Together with their families",
    daysToGo: (days) => (days === 1 ? "1 day to go" : `${days} days to go`),
    today: "The day is here",
    families: "With the blessings of",
    withLove: "With love,",
    venue: "The Venue",
    openInMaps: "Open in Maps",
    previous: "Previous",
    next: "Next",
    ofCount: (index, count) => `${index} of ${count}`,
    dressCode: "Dress Code",
    celebrate: "We can't wait to celebrate with you",
    watchAgain: "Watch the opening again",
  },
  hi: {
    loading: "आपका निमंत्रण आ रहा है",
    openGates: "महल के दरवाज़े खोलने के लिए छुइए",
    together: "अपने परिवारों के साथ",
    daysToGo: (days) => `${days} दिन बाकी`,
    today: "आज ही वह दिन है",
    families: "आशीर्वाद सहित",
    withLove: "सप्रेम,",
    venue: "समारोह स्थल",
    openInMaps: "मैप में खोलें",
    previous: "पिछला",
    next: "अगला",
    ofCount: (index, count) => `${count} में से ${index}`,
    dressCode: "पहनावा",
    celebrate: "आपके साथ जश्न मनाने का इंतज़ार है",
    watchAgain: "शुरुआत फिर से देखिए",
  },
};

export function chandniCopy(language: CardLanguage): ChandniCopy {
  return COPY[language];
}

/** What the cover asks a guest to do, in each language: the shell's button carries it. */
export const GATES_PROMPT: Readonly<Record<CardLanguage, string>> = {
  en: COPY.en.openGates,
  hi: COPY.hi.openGates,
};

/** The loader's line, in each language. */
export const LOADING_TEXT: Readonly<Record<CardLanguage, string>> = {
  en: COPY.en.loading,
  hi: COPY.hi.loading,
};

/** Script lines sit taller in Devanagari, whose marks reach above and below the line. */
export function scriptLeading(language: CardLanguage): number {
  return language === "hi" ? 1.5 : 1.2;
}

/**
 * The theme the reply form is drawn in on this card: an ivory card with
 * plum ink, plum for what is chosen. The form sets every colour it has from
 * the theme it is handed, so this is all that puts it on the card over the
 * candle-lit steps; its fields, its rules and its checks are untouched.
 */
export function replyTheme(theme: Theme): Theme {
  return {
    ...theme,
    background: IVORY,
    surface: "#FFFAF2",
    accent: PLUM,
    textPrimary: "#2A1E36",
    textMuted: "#5A4766",
    roles: {
      heading: PLUM,
      title: PLUM,
      detail: "#2A1E36",
      mark: GOLD_DEEP,
      body: "#2A1E36",
    },
  };
}
