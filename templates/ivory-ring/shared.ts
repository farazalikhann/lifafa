import type { CSSProperties } from "react";
import { calendarPageText, formatWhen } from "@/lib/cardFormat";
import { fontFamilyOf, getFontPair, namesFaceOf, pairRoleVar } from "@/lib/fontPairs";
import type { Theme } from "@/lib/themes";
import type { CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";
import type { OccasionId } from "@/types/occasion";
import type { FontPairId } from "@/types/style";

/**
 * What Ivory Ring's parts share: its colours, its faces, its own words, and
 * how it reads the day and the time out of the event's ordinary fields.
 */

/** The page, and the paper the ring's picture was levelled to (public/decor/ivory-ring). */
export const PAPER = "#F6F1E7";
/** What lies on it: the functions, the reply. */
export const SHEET = "#FDFAF3";
export const INK = "#3A3327";
export const INK_SOFT = "#62584A";
export const GOLD_DEEP = "#7A5A1E";

export interface RingFonts {
  /** The couple's names and the script headings. */
  names: CSSProperties;
  /** Figures and the functions' names: Playfair Display, the card's own (ring.module.css). */
  heading: CSSProperties;
  /** Everything read: Cormorant Garamond. */
  body: CSSProperties;
  /** The small capitals. */
  label: CSSProperties;
  /** The same in its true italic, the card's own file. */
  italic: CSSProperties;
}

/** The Latin faces are this design's, whatever the pair; behind them stand the pair's, for Hindi. */
export function ringFonts(fontPairId: FontPairId): RingFonts {
  const pair = getFontPair(fontPairId);
  const names = namesFaceOf(pair);
  const heading = fontFamilyOf(pairRoleVar(pair, "heading"), pair.headingFallback);

  return {
    names: {
      fontFamily: fontFamilyOf(names.variable, names.fallback),
      fontWeight: names.weight,
      letterSpacing: names.tracking,
    },
    heading: { fontFamily: `"Ring Playfair", ${heading}`, fontWeight: 400 },
    body: { fontFamily: heading, fontWeight: 500 },
    label: { fontFamily: heading, fontWeight: 600 },
    italic: { fontFamily: `"Ring Garamond Italic", ${heading}`, fontStyle: "italic", fontWeight: 400 },
  };
}

interface RingCopy {
  invited: string;
  /** Over the names, by what is being celebrated. */
  toThe: (occasionId: OccasionId) => string;
  families: string;
  /** Where the host has written no note of their own. */
  request: string;
  scroll: string;
  theDate: string;
  slide: string;
  slideHint: string;
  countingDown: string;
  units: readonly [string, string, string, string];
  celebration: string;
  celebrations: string;
  onwards: (time: string) => string;
  timeToBeAnnounced: string;
  venue: string;
  withLove: string;
}

/* TODO(Faraz): verify these Hindi lines with a native reader before a Hindi card uses them. */
const COPY: Readonly<Record<CardLanguage, RingCopy>> = {
  en: {
    invited: "You are invited",
    toThe: (occasionId) =>
      occasionId === "engagement" ? "to the engagement of" : "to celebrate with",
    families: "Together with our families",
    request: "Two hearts, one promise. We would love to have you with us as we begin our forever.",
    scroll: "Scroll",
    theDate: "Save the Date",
    slide: "Slide the ring",
    slideHint: "Slide the ring across to see the date",
    countingDown: "Counting down to the celebration",
    units: ["Days", "Hours", "Mins", "Secs"],
    celebration: "The Celebration",
    celebrations: "The Celebrations",
    onwards: (time) => `${time} onwards`,
    timeToBeAnnounced: "Time to be announced",
    venue: "The Venue",
    withLove: "With love",
  },
  hi: {
    invited: "आप आमंत्रित हैं",
    toThe: (occasionId) => (occasionId === "engagement" ? "सगाई के शुभ अवसर पर" : "हमारी ख़ुशी में"),
    families: "दोनों परिवारों की ओर से",
    request: "दो दिल, एक वादा। इस नई शुरुआत में आपका साथ हमारी ख़ुशी बढ़ाएगा।",
    scroll: "नीचे देखें",
    theDate: "तारीख़ याद रखें",
    slide: "अंगूठी सरकाइए",
    slideHint: "तारीख़ देखने के लिए अंगूठी को सरकाइए",
    countingDown: "शुभ घड़ी में बस इतना समय",
    units: ["दिन", "घंटे", "मिनट", "सेकंड"],
    celebration: "समारोह",
    celebrations: "समारोह",
    onwards: (time) => `${time} से`,
    timeToBeAnnounced: "समय की सूचना जल्द",
    venue: "स्थान",
    withLove: "प्यार सहित",
  },
};

export function ringCopy(language: CardLanguage): RingCopy {
  return COPY[language];
}

/** On the closed cover, and what its button is called. */
export const BOX_PROMPT: Readonly<Record<CardLanguage, string>> = {
  en: "Tap the box to open",
  hi: "खोलने के लिए डिब्बी को छुइए",
};

/** Script lines sit taller in Devanagari, whose marks reach above and below the line. */
export function scriptLeading(language: CardLanguage): number {
  return language === "hi" ? 1.5 : 1.12;
}

/** A name's size in the script, smaller for a long one so it stays on one line inside the ring at 320px. */
export function nameSize(name: string, fullRem: number): string {
  const length = Array.from(name).length;
  const scale = length <= 8 ? 1 : length <= 11 ? 0.86 : length <= 14 ? 0.72 : length <= 20 ? 0.56 : 0.46;

  return `${(fullRem * scale).toFixed(3)}rem`;
}

/** "Wednesday, 17 February 2027", or null with no date set. */
export function dayLine(date: string, language: CardLanguage): string | null {
  return formatWhen(date, "", language);
}

/** "10:00 AM onwards", or null with no time set. */
export function timeLine(date: string, time: string, language: CardLanguage): string | null {
  const at = calendarPageText(date, time, language)?.time ?? null;

  return at === null ? null : ringCopy(language).onwards(at);
}

/** Which still life stands over a function: the glasses for an evening of its own, the rings for the rest. */
export function functionPicture(label: string, time: string): "rings" | "glasses" {
  if (/cocktail|party|reception|sangeet|dinner|कॉकटेल|पार्टी|रिसेप्शन|संगीत/i.test(label)) {
    return "glasses";
  }

  const hour = /^(\d{1,2}):/.exec(time.trim())?.[1];

  return hour !== undefined && Number(hour) >= 18 ? "glasses" : "rings";
}

/** The venue and its address on one line. */
export function venueLine(name: string, address: string): string {
  return [name.trim(), address.trim()].filter((part) => part.length > 0).join(", ");
}

/** What the card is for, under the names: the event's own title. */
export function titleOf(draft: EventDraft): string {
  return draft.eventTitle.trim();
}

/** The theme the reply form is drawn in on this card. Its fields, its rules and its checks are untouched. */
export function ringTheme(theme: Theme): Theme {
  return {
    ...theme,
    background: PAPER,
    surface: SHEET,
    accent: GOLD_DEEP,
    textPrimary: INK,
    textMuted: INK_SOFT,
    roles: {
      heading: GOLD_DEEP,
      title: INK,
      detail: INK,
      mark: GOLD_DEEP,
      body: INK_SOFT,
    },
  };
}
