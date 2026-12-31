import type { CSSProperties } from "react";
import { calendarPageText, formatWhen } from "@/lib/cardFormat";
import { fontFamilyOf, getFontPair, namesFaceOf, pairRoleVar } from "@/lib/fontPairs";
import type { Theme } from "@/lib/themes";
import type { CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";
import type { OccasionId } from "@/types/occasion";
import type { FontPairId } from "@/types/style";

/**
 * What Lakeside Blush's parts share: its colours, its faces, its own words, and
 * how it reads the day and the time out of the event's ordinary fields.
 */

/** The page: warm ivory. */
export const PAPER = "#FBF4EC";
/** What lies on it: the functions, the reply. */
export const SHEET = "#FFFAF5";
export const INK = "#463834";
export const INK_SOFT = "#6B5852";
export const ROSE_DEEP = "#8A4B47";

export interface BlushFonts {
  /** The couple's names and the headings: Mea Culpa, a script with large, turned capitals. */
  names: CSSProperties;
  /** The short lines round them: Alex Brush, a rounder script that stays clear when small. */
  script: CSSProperties;
  /** Figures and the functions' names, and everything read: Cormorant Infant, a little heavy. */
  heading: CSSProperties;
  body: CSSProperties;
  /** The small capitals. */
  label: CSSProperties;
  italic: CSSProperties;
}

/** The Latin faces are this design's own files (blush.module.css); behind them stand the pair's, for Hindi. */
export function blushFonts(fontPairId: FontPairId): BlushFonts {
  const pair = getFontPair(fontPairId);
  const names = namesFaceOf(pair);
  const script = fontFamilyOf(names.variable, names.fallback);
  const heading = fontFamilyOf(pairRoleVar(pair, "heading"), pair.headingFallback);

  return {
    names: { fontFamily: `"Blush Culpa", ${script}`, fontWeight: 400 },
    script: { fontFamily: `"Blush Brush", ${script}`, fontWeight: 400 },
    heading: { fontFamily: `"Blush Infant", ${heading}`, fontWeight: 600 },
    body: { fontFamily: `"Blush Infant", ${heading}`, fontWeight: 600 },
    label: { fontFamily: `"Blush Infant", ${heading}`, fontWeight: 600 },
    italic: { fontFamily: `"Blush Infant", ${heading}`, fontStyle: "italic", fontWeight: 600 },
  };
}

interface BlushCopy {
  invited: string;
  /** Over the names, by what is being celebrated: `ceremony` where the event's title calls it one. */
  toThe: (occasionId: OccasionId, ceremony: boolean) => string;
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
const COPY: Readonly<Record<CardLanguage, BlushCopy>> = {
  en: {
    invited: "You are warmly invited",
    toThe: (occasionId, ceremony) =>
      occasionId === "engagement" ? `to the Engagement${ceremony ? " Ceremony" : ""} of` : "to celebrate with",
    families: "Together with our families",
    request:
      "With their blessings, we warmly invite you to celebrate this day with us.\nYour presence will make it complete.",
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

export function blushCopy(language: CardLanguage): BlushCopy {
  return COPY[language];
}

/** On the closed cover, and what its button is called. */
export const WINDOW_PROMPT: Readonly<Record<CardLanguage, string>> = {
  en: "Tap the window to open",
  hi: "खोलने के लिए झरोखे को छुइए",
};

/** Script lines sit taller in Devanagari, whose marks reach above and below the line. */
export function scriptLeading(language: CardLanguage): number {
  return language === "hi" ? 1.45 : 1.02;
}

/**
 * A name's size in the script: a share of --lb-name (blush.module.css), which
 * is as large as the screen allows, smaller for a long one so that it stays on
 * one line at 320px.
 */
export function nameSize(name: string, of = 1): string {
  const length = Array.from(name).length;
  const scale = length <= 8 ? 1 : length <= 11 ? 0.84 : length <= 14 ? 0.7 : length <= 20 ? 0.56 : 0.44;

  return `calc(var(--lb-name) * ${(of * (of < 1 ? Math.max(scale, 0.7) : scale)).toFixed(3)})`;
}

/** "Priyanka (Pia)" as the name and the pet name after it; a name with none is all name. */
export function nameParts(name: string): { name: string; pet: string | null } {
  const found = /^(.*\S)\s*\(([^()]*\S)\s*\)$/.exec(name.trim());

  return found === null ? { name: name.trim(), pet: null } : { name: found[1], pet: found[2].trim() };
}

/** "Wednesday, 17 February 2027", or null with no date set. */
export function dayLine(date: string, language: CardLanguage): string | null {
  return formatWhen(date, "", language);
}

/** "10:00 AM onwards", or null with no time set. */
export function timeLine(date: string, time: string, language: CardLanguage): string | null {
  const at = calendarPageText(date, time, language)?.time ?? null;

  return at === null ? null : blushCopy(language).onwards(at);
}

/** Which picture stands over a function: the lit garden for an evening of its own, the rings for the rest. */
export function functionPicture(label: string, time: string): "rings" | "garden" {
  if (/cocktail|party|reception|sangeet|dinner|कॉकटेल|पार्टी|रिसेप्शन|संगीत/i.test(label)) {
    return "garden";
  }

  const hour = /^(\d{1,2}):/.exec(time.trim())?.[1];

  return hour !== undefined && Number(hour) >= 18 ? "garden" : "rings";
}

/** The venue and its address on one line. */
export function venueLine(name: string, address: string): string {
  return [name.trim(), address.trim()].filter((part) => part.length > 0).join(", ");
}

/** Whether the event is titled "Engagement Ceremony": the line over the names says it so. */
export function isCeremony(draft: EventDraft, occasionId: OccasionId): boolean {
  return occasionId === "engagement" && draft.eventTitle.trim().toLowerCase() === "engagement ceremony";
}

/**
 * The event's own title, for under the names, or "" where the line over the
 * names has said it already ("to the Engagement of", then "Engagement").
 */
export function titleShown(draft: EventDraft, occasionId: OccasionId): string {
  const title = draft.eventTitle.trim();

  return title.toLowerCase() === occasionId || isCeremony(draft, occasionId) ? "" : title;
}

/** The theme the reply form is drawn in on this card. Its fields, its rules and its checks are untouched. */
export function blushTheme(theme: Theme): Theme {
  return {
    ...theme,
    background: PAPER,
    surface: SHEET,
    accent: ROSE_DEEP,
    textPrimary: INK,
    textMuted: INK_SOFT,
    roles: {
      heading: ROSE_DEEP,
      title: INK,
      detail: INK,
      mark: ROSE_DEEP,
      body: INK_SOFT,
    },
  };
}
