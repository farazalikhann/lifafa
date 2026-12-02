import type { CSSProperties } from "react";
import { fontFamilyOf, getFontPair, namesFaceOf, pairRoleVar } from "@/lib/fontPairs";
import type { Theme } from "@/lib/themes";
import type { CardLanguage } from "@/types/card";
import type { FontPairId } from "@/types/style";

/**
 * What Mulmul's parts share: its colours, its three faces, its words in
 * English and Hindi, and the theme its reply form is set in.
 */

/* Deep rose brown: every word on the card. */
export const INK = "#5B3A33";
/* Quieter lines: still 6.3:1 on ivory and 4.9:1 on blush. */
export const INK_SOFT = "#7A5149";
/* The peach of the thread: rules, ornaments and edges, never words. */
export const PEACH = "#C9826B";
/* The peach deep enough to carry words and fill a button: 5.8:1 on ivory, 4.5:1 on blush. */
export const PEACH_DEEP = "#8F4F3C";
export const IVORY = "#FBF6EF";
export const BLUSH = "#F3D6C8";
/* Gold, as a hairline only. */
export const GOLD = "#B8893B";

export interface MulmulFonts {
  /** The couple's names: the pair's script face. */
  names: CSSProperties;
  /** Headings, the date and the initials' "&": the pair's serif. */
  heading: CSSProperties;
  /** Sentences: the pair's text face. */
  body: CSSProperties;
}

/** The three faces of the card's font pair, each with its Devanagari face behind it. */
export function mulmulFonts(fontPairId: FontPairId): MulmulFonts {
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

interface MulmulCopy {
  /** Under the petal while the card loads. */
  loading: string;
  /** Under the veil: what a guest does to it. */
  liftVeil: string;
  /** The same, under reduced motion, where nothing lifts. */
  tapToOpen: string;
  /** Inside the arch, over the names. */
  together: string;
  /** The rolled banner's button. */
  unroll: string;
  /** Under the date: how long is left. */
  daysToGo: (days: number) => string;
  /** On the day itself. */
  today: string;
  /** Over the parents' names. */
  families: string;
  /** On the rumaal, under the note. */
  withLove: string;
  /** Over the book. */
  venue: string;
  /** The book's button. */
  openHaveli: string;
  /** Under the book. */
  openInMaps: string;
  /** The fan's button. */
  openFan: string;
  previous: string;
  next: string;
  /** "2 of 4", under a function. */
  ofCount: (index: number, count: number) => string;
  /** Over the box. */
  dressCode: string;
  /** The box's button. */
  openBox: string;
  /** The potli's button. */
  openReply: string;
  /** The closing's line over the names. */
  celebrate: string;
  /** The closing's button. */
  watchAgain: string;
}

/* TODO(Faraz): verify these Hindi lines with a native reader before launch. */
const COPY: Readonly<Record<CardLanguage, MulmulCopy>> = {
  en: {
    loading: "Your invitation is on its way",
    liftVeil: "Touch to lift the veil",
    tapToOpen: "Tap to open",
    together: "Together with their families",
    unroll: "Unroll the date",
    daysToGo: (days) => (days === 1 ? "1 day to go" : `${days} days to go`),
    today: "The day is here",
    families: "With the blessings of",
    withLove: "With love,",
    venue: "The Venue",
    openHaveli: "Open the haveli",
    openInMaps: "Open in Maps",
    openFan: "Open the fan",
    previous: "Previous",
    next: "Next",
    ofCount: (index, count) => `${index} of ${count}`,
    dressCode: "Dress Code",
    openBox: "Open the box",
    openReply: "Open your reply",
    celebrate: "We can't wait to celebrate with you",
    watchAgain: "Watch the opening again",
  },
  hi: {
    loading: "आपका निमंत्रण आ रहा है",
    liftVeil: "पर्दा हटाने के लिए छुइए",
    tapToOpen: "खोलने के लिए छुइए",
    together: "अपने परिवारों के साथ",
    unroll: "तारीख़ खोलिए",
    daysToGo: (days) => `${days} दिन बाकी`,
    today: "आज ही वह दिन है",
    families: "आशीर्वाद सहित",
    withLove: "सप्रेम,",
    venue: "समारोह स्थल",
    openHaveli: "हवेली खोलिए",
    openInMaps: "मैप में खोलें",
    openFan: "पंखा खोलिए",
    previous: "पिछला",
    next: "अगला",
    ofCount: (index, count) => `${count} में से ${index}`,
    dressCode: "पहनावा",
    openBox: "डिब्बा खोलिए",
    openReply: "अपना जवाब खोलिए",
    celebrate: "आपके साथ जश्न मनाने का इंतज़ार है",
    watchAgain: "शुरुआत फिर से देखिए",
  },
};

export function mulmulCopy(language: CardLanguage): MulmulCopy {
  return COPY[language];
}

/** What the cover asks a guest to do, in each language: the shell's button carries it. */
export const VEIL_PROMPT: Readonly<Record<CardLanguage, string>> = {
  en: COPY.en.liftVeil,
  hi: COPY.hi.liftVeil,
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
 * The theme the reply form is drawn in on this card: ivory, rose brown ink
 * and the deep peach for what is chosen. The form sets every colour it has
 * from the theme it is handed, so this is all that puts it on the potli's
 * card; its fields, its rules and its checks are untouched.
 */
export function replyTheme(theme: Theme): Theme {
  return {
    ...theme,
    background: IVORY,
    surface: "#FFFBF6",
    accent: PEACH_DEEP,
    textPrimary: INK,
    textMuted: INK_SOFT,
    roles: {
      heading: INK,
      title: INK,
      detail: INK,
      mark: PEACH_DEEP,
      body: INK,
    },
  };
}
