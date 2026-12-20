import type { CSSProperties } from "react";
import { calendarPageText } from "@/lib/cardFormat";
import { cardCopy } from "@/lib/cardLanguage";
import { fontFamilyOf, getFontPair, namesFaceOf, pairRoleVar } from "@/lib/fontPairs";
import type { Theme } from "@/lib/themes";
import type { CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";
import type { FontPairId } from "@/types/style";

/**
 * What Monisha Ivory's parts share: its colours, its faces, its own words,
 * and how it reads the dates, the place and the families out of the event's
 * ordinary fields.
 */

export const CREAM = "#FAF5EE";
export const IVORY = "#FDFBF7";
export const CRIMSON = "#A81C24";
export const GOLD_DEEP = "#8E681E";
export const INK = "#3B2820";
export const INK_SOFT = "#5D4334";

export interface IvoryFonts {
  /** The couple's names and the script lines. */
  names: CSSProperties;
  /** Section headings and figures: Playfair Display, the card's own (ivory.module.css). */
  heading: CSSProperties;
  /** Everything read: Cormorant Garamond. */
  body: CSSProperties;
  /** The small capitals over and under things: the same, heavier. */
  label: CSSProperties;
  /** The same in its true italic, the card's own file. */
  italic: CSSProperties;
}

/**
 * The card's faces. The Latin ones are this design's, whatever the pair; the
 * pair's stacks stand behind them, so Hindi is set in the pair's Devanagari.
 */
export function ivoryFonts(fontPairId: FontPairId): IvoryFonts {
  const pair = getFontPair(fontPairId);
  const names = namesFaceOf(pair);
  const heading = fontFamilyOf(pairRoleVar(pair, "heading"), pair.headingFallback);

  return {
    names: {
      fontFamily: fontFamilyOf(names.variable, names.fallback),
      fontWeight: names.weight,
      letterSpacing: names.tracking,
    },
    heading: { fontFamily: `"Ivory Playfair", ${heading}`, fontWeight: 400 },
    body: { fontFamily: heading, fontWeight: 500 },
    label: { fontFamily: heading, fontWeight: 600 },
    italic: { fontFamily: `"Ivory Garamond Italic", ${heading}`, fontStyle: "italic", fontWeight: 400 },
  };
}

interface IvoryCopy {
  shubhVivah: string;
  youreInvited: string;
  untie: string;
  untieHint: string;
  blessings: string;
  union: string;
  families: string;
  bride: string;
  groom: string;
  /** Where the host has written no note of their own. */
  request: string;
  scroll: string;
  saveTheDate: string;
  pullToReveal: string;
  pullHint: string;
  revealed: (dates: string) => string;
  celebrationsAt: string;
  countingDown: string;
  units: readonly [string, string, string, string];
  celebrations: string;
  festivities: string;
  timeToBeAnnounced: string;
  swipe: string;
  moments: string;
  ourStory: string;
  location: string;
  howToReach: string;
  withLove: string;
}

/* TODO(Faraz): verify these Hindi lines with a native reader before a Hindi card uses them. */
const COPY: Readonly<Record<CardLanguage, IvoryCopy>> = {
  en: {
    shubhVivah: "Shubh Vivah",
    youreInvited: "You're invited",
    untie: "Untie the ribbon",
    untieHint: "Tap or pull a tail",
    blessings: "Blessings of Lord Ganesha",
    union: "Sacred Union of Hearts",
    families: "Together with their families",
    bride: "The Bride",
    groom: "The Groom",
    request: "request the pleasure of your company at their wedding",
    scroll: "Scroll",
    saveTheDate: "Save the date",
    pullToReveal: "Pull to Reveal",
    pullHint: "Tap or pull the rope down",
    revealed: (dates) => `${dates} revealed`,
    celebrationsAt: "Celebrations at",
    countingDown: "Counting down to the celebrations",
    units: ["Days", "Hours", "Mins", "Secs"],
    celebrations: "The celebrations",
    festivities: "Wedding Festivities",
    timeToBeAnnounced: "Time to be announced",
    swipe: "Swipe to see every function",
    moments: "Moments",
    ourStory: "Our Story",
    location: "Location",
    howToReach: "How to Reach",
    withLove: "With love",
  },
  hi: {
    shubhVivah: "शुभ विवाह",
    youreInvited: "आप आमंत्रित हैं",
    untie: "रिबन खोलिए",
    untieHint: "छुइए या खींचिए",
    blessings: "श्री गणेश जी के आशीर्वाद से",
    union: "दो दिलों का पवित्र मिलन",
    families: "दोनों परिवारों की ओर से",
    bride: "वधू",
    groom: "वर",
    request: "विवाह के शुभ अवसर पर आप सादर आमंत्रित हैं",
    scroll: "नीचे देखें",
    saveTheDate: "तारीख़ याद रखें",
    pullToReveal: "खींचकर देखिए",
    pullHint: "डोरी को छुइए या नीचे खींचिए",
    revealed: (dates) => dates,
    celebrationsAt: "समारोह स्थल",
    countingDown: "शुभ घड़ी में बस इतना समय",
    units: ["दिन", "घंटे", "मिनट", "सेकंड"],
    celebrations: "शुभ कार्यक्रम",
    festivities: "विवाह के समारोह",
    timeToBeAnnounced: "समय की सूचना जल्द",
    swipe: "सभी कार्यक्रम देखने के लिए खिसकाइए",
    moments: "यादगार पल",
    ourStory: "हमारी कहानी",
    location: "स्थान",
    howToReach: "कैसे पहुँचें",
    withLove: "प्यार सहित",
  },
};

export function ivoryCopy(language: CardLanguage): IvoryCopy {
  return COPY[language];
}

/** On the closed cover, and what its button is called. */
export const SEAL_PROMPT: Readonly<Record<CardLanguage, string>> = {
  en: "Tap the seal to open",
  hi: "खोलने के लिए मुहर को छुइए",
};

/** Script lines sit taller in Devanagari, whose marks reach above and below the line. */
export function scriptLeading(language: CardLanguage): number {
  return language === "hi" ? 1.5 : 1.15;
}

/** A name's size in the script, smaller for a long one so it stays on one line at 360px. */
export function nameSize(name: string, fullPx: number): string {
  const length = Array.from(name).length;
  const scale = length <= 10 ? 1 : length <= 14 ? 0.86 : length <= 20 ? 0.7 : 0.6;

  return `${((fullPx * scale) / 16).toFixed(3)}rem`;
}

/* ───── The dates, from the first function to the last. ───── */

export interface CelebrationDates {
  /** "23 – 25 January 2027" */
  full: string;
  /** "23 – 25 January" */
  short: string;
  /** "23, 24 & 25" */
  days: string;
  month: string;
  year: string;
}

/** The days the celebrations run over: the main event's and every function's. Null with no date set. */
export function celebrationDates(draft: EventDraft, language: CardLanguage): CelebrationDates | null {
  const days = [...new Set([draft.eventDate, ...draft.subEvents.map((entry) => entry.date)])]
    .sort()
    .map((date) => calendarPageText(date, "", language))
    .filter((page) => page !== null);
  const first = days[0];
  const last = days[days.length - 1];

  if (first === undefined || last === undefined) {
    return null;
  }

  if (days.length === 1) {
    return {
      full: `${first.day} ${first.month} ${first.year}`,
      short: `${first.day} ${first.month}`,
      days: first.day,
      month: first.month,
      year: first.year,
    };
  }

  if (first.month === last.month && first.year === last.year) {
    const short = `${first.day} – ${last.day} ${first.month}`;

    return {
      full: `${short} ${first.year}`,
      short,
      days:
        days.length <= 3
          ? `${days.slice(0, -1).map((page) => page.day).join(", ")} & ${last.day}`
          : `${first.day} – ${last.day}`,
      month: first.month,
      year: first.year,
    };
  }

  const short = `${first.day} ${first.month} – ${last.day} ${last.month}`;

  return {
    full: `${short} ${last.year}`,
    short,
    days: `${first.day} – ${last.day}`,
    month: `${first.month} – ${last.month}`,
    year: first.year === last.year ? last.year : `${first.year} – ${last.year}`,
  };
}

/* ───── The place, short. ───── */

/** A state or the country at the end of an address, which the short form leaves off. */
const STATE =
  /^(?:u\.?\s?p|m\.?\s?p|a\.?\s?p|h\.?\s?p|w\.?\s?b|j\s?&\s?k|uttar pradesh|madhya pradesh|andhra pradesh|himachal pradesh|arunachal pradesh|west bengal|rajasthan|bihar|jharkhand|haryana|punjab|gujarat|maharashtra|karnataka|kerala|tamil nadu|telangana|odisha|assam|uttarakhand|chhattisgarh|goa|india|bharat|उत्तर प्रदेश|मध्य प्रदेश|राजस्थान|बिहार|हरियाणा|भारत|उ\.?\s?प्र)\.?$/i;

/** "Rani Avenue, Old Town, Agra, U.P. 282001" as "Old Town, Agra". */
export function shortPlace(address: string): string {
  const parts = address
    .replace(/\b\d{3}\s?\d{3}\b/g, "")
    .split(/[,\n]/)
    .map((part) => part.replace(/^[\s-]+|[\s-]+$/g, ""))
    .filter((part) => part.length > 0);

  while (parts.length > 1 && STATE.test(parts[parts.length - 1])) {
    parts.pop();
  }

  return parts.slice(-2).join(", ");
}

/** The venue and its short place on one line. */
export function venueLine(name: string, address: string): string {
  return [name.trim(), shortPlace(address)].filter((part) => part.length > 0).join(", ");
}

/* ───── The families. ───── */

export interface FamilyLines {
  side: "bride" | "groom";
  /** "Daughter of Smt. A & Sh. B", or empty. */
  parents: string;
  /** "Granddaughter of Late Smt. C & Late Sh. D", where the host wrote one. */
  grandparents: string;
}

const GRANDPARENTS = /grand[\s-]?(?:daughter|son)\b|(?:सु)?पौत्री|(?:सु)?पौत्र/i;
const DAUGHTER = /^(?:d\s?\/\s?o\b|daughter\b|(?:सु)?पुत्री)/i;
const SON = /^(?:s\s?\/\s?o\b|son\b|(?:सु)?पुत्र(?!ी))/i;

function sideOf(parents: string): FamilyLines["side"] | null {
  return DAUGHTER.test(parents) ? "bride" : SON.test(parents) ? "groom" : null;
}

/**
 * Each side's lines, out of the one "parents" field the form has for it.
 *
 * A host who writes "Daughter of A & B, Granddaughter of C & D" there gets
 * the two lines an Indian card sets them in: the field is cut before
 * "Granddaughter of" or "Grandson of" (or the Hindi), and a plain "A & B" is
 * given its "Daughter of" or "Son of".
 *
 * Whose card is whose is read from the same words. Where they do not say,
 * the first name is the groom's and the second the bride's, as everywhere
 * else on Lifafa (coupleOf in lib/cardSections.ts).
 */
export function familyLines(draft: EventDraft, language: CardLanguage): readonly [FamilyLines, FamilyLines] {
  const one = draft.partyOneParents?.trim() ?? "";
  const two = draft.partyTwoParents?.trim() ?? "";
  const first = sideOf(one) ?? (sideOf(two) === "groom" ? "bride" : "groom");
  const second = sideOf(two) ?? (first === "bride" ? "groom" : "bride");

  const lines = (text: string, side: FamilyLines["side"]): FamilyLines => {
    const cut = GRANDPARENTS.exec(text);
    const parents = (cut === null ? text : text.slice(0, cut.index)).replace(/[\s,;|.।·-]+$/, "");
    const { sonOf, daughterOf } = cardCopy(language).family;

    return {
      side,
      parents:
        parents.length === 0 || sideOf(parents) !== null
          ? parents
          : `${side === "bride" ? daughterOf : sonOf} ${parents}`,
      grandparents: cut === null ? "" : text.slice(cut.index).trim(),
    };
  };

  return [lines(one, first), lines(two, second)];
}

/**
 * The theme the reply form is drawn in on this card. The form sets every
 * colour it has from the theme it is handed; its fields, its rules and its
 * checks are untouched.
 */
export function ivoryTheme(theme: Theme): Theme {
  return {
    ...theme,
    background: CREAM,
    surface: IVORY,
    accent: CRIMSON,
    textPrimary: INK,
    textMuted: "#6E5242",
    roles: {
      heading: CRIMSON,
      title: INK,
      detail: INK,
      mark: GOLD_DEEP,
      body: INK_SOFT,
    },
  };
}
