/**
 * A birthday wish: what one person makes for another, and everything the
 * wish page (components/wish/WishPlayer.tsx) is drawn from. No imports, so the
 * server, the page and any script can read it alike.
 *
 * The page is a short story the birthday person taps through: a bow and arrow
 * opening, candles to blow out, memories under stars, lanterns carrying
 * reasons, a letter in an envelope, and a finale. The scenes a wish has no
 * content for are left out (wishScenes).
 */

export type WishThemeId = "gulab" | "samundar" | "shaam";
export type WishMusicId = "lori" | "masti" | "sukoon";

export interface WishPhoto {
  /** An image URL: a file, or a data: URL. */
  src: string;
  /** A few words under the photo; may be empty. */
  caption: string;
}

export interface WishData {
  /** The birthday person, as the maker calls them. */
  to: string;
  /** Who made it. */
  from: string;
  /** The age they turn; null to leave it unsaid. */
  age: number | null;
  /**
   * The birthday, YYYY-MM-DD; null for none. Before midnight at its start, on
   * the birthday person's own clock, the page counts down to it, and lets
   * them peek.
   */
  date: string | null;
  theme: WishThemeId;
  music: WishMusicId;
  /** Up to six; none leaves the memories scene out. */
  photos: readonly WishPhoto[];
  /** Up to five; blank ones are ignored, and none leaves the lanterns out. */
  reasons: readonly string[];
  /** The letter; blank falls back to the Hinglish template. */
  letter: string;
}

export interface WishTheme {
  name: string;
  /** Background, its lighter middle, ink, accent and soft accent. */
  pb: string;
  pb2: string;
  pi: string;
  pa: string;
  ps: string;
}

export const WISH_THEMES: Readonly<Record<WishThemeId, WishTheme>> = {
  gulab: { name: "Gulabi raat", pb: "#2b0a17", pb2: "#5a1430", pi: "#fff1f4", pa: "#ff7a9c", ps: "#ffc2d1" },
  samundar: { name: "Samundar", pb: "#061f33", pb2: "#10456b", pi: "#eef8ff", pa: "#ff8a65", ps: "#ffd3c2" },
  shaam: { name: "Shaam", pb: "#2a1205", pb2: "#6a2c0e", pi: "#fff5ea", pa: "#ffb15c", ps: "#ffe0b8" },
};

export interface WishMusic {
  name: string;
  description: string;
  /** Beats a minute; the tune moves in eighths of it. */
  bpm: number;
  wave: "sine" | "triangle";
  /** Semitones the tune sits above its chord. */
  up: number;
  vol: number;
  /** Long held chords under a sparse tune, in place of a running one. */
  pad?: boolean;
  /** Which chord note each of the bar's eight steps plays. */
  pattern: readonly number[];
}

/** Three moods, played in the browser by Web Audio (components/wish/music.ts): no audio files. */
export const WISH_MUSIC: Readonly<Record<WishMusicId, WishMusic>> = {
  lori: { name: "Music box", description: "Dheema, pyaara", bpm: 84, wave: "sine", up: 12, vol: 0.09, pattern: [0, 1, 2, 3, 2, 1, 0, 2] },
  masti: { name: "Masti", description: "Khushi wala, tez", bpm: 126, wave: "triangle", up: 0, vol: 0.1, pattern: [0, 2, 1, 3, 0, 2, 3, 1] },
  sukoon: { name: "Sukoon", description: "Shaant, lambi dhun", bpm: 66, wave: "sine", up: 0, vol: 0.05, pad: true, pattern: [0, 2, 1, 3, 2, 0, 3, 1] },
};

export const WISH_THEME_IDS = Object.keys(WISH_THEMES) as WishThemeId[];
export const WISH_MUSIC_IDS = Object.keys(WISH_MUSIC) as WishMusicId[];

/** What the editor (components/wish/editor/) lets a maker write, and what a saved wish is held to (lib/wish/stored.ts). */
export const WISH_LIMITS = {
  /** Either name. */
  name: 24,
  photos: 6,
  caption: 40,
  reasons: 5,
  reason: 70,
  letter: 800,
  /** The longest side of a photo once the browser has shrunk it. */
  photoSide: 900,
} as const;

/** The editor's "Idea do": a reason to start from, one not already used. */
export const WISH_REASON_IDEAS: readonly string[] = [
  "Tumhari hansi sabse pyaari hai",
  "Bina kahe sab samajh jaate ho",
  "Mushkil mein sabse pehle tum aate ho",
  "Tumhare saath chai ka swaad alag hai",
  "Tum mujhe behtar insaan banate ho",
  "Tumhari bakwaas sunne mein bhi maza aata hai",
  "Tumhare saath chup rehna bhi achha lagta hai",
  "Tum mera sabse safe jagah ho",
];

export type LetterTemplateId = "hing" | "eng" | "shayari";

/** Letters to start from, each with the birthday person's name in it. */
export const LETTER_TEMPLATES: Readonly<Record<LetterTemplateId, (name: string) => string>> = {
  hing: (n) =>
    `Happy birthday ${n}!\n\nAaj ka din sirf tumhara hai. Tum ho to sab kuch thoda zyada roshan lagta hai. Tumhari hansi, tumhari baatein, tumhara gussa bhi, sab kuch mere liye khaas hai.\n\nBas yahi dua hai ki tum hamesha aise hi muskurate raho, aur ye saal tumhe woh sab de jo tum chahte ho.`,
  eng: (n) =>
    `Happy birthday ${n}!\n\nSome people make ordinary days feel like celebrations, and you are one of them. Thank you for every laugh, every late night talk and every time you stayed.\n\nI hope this year is as kind to you as you are to everyone around you.`,
  shayari: (n) =>
    `Chaand se kaha ek din, zara roshni udhaar de,\nbola, jiske paas ${n} ho, use meri kya zaroorat hai.\n\nHar saal tumhari muskaan aur gehri ho,\nhar adhoori khwahish ab poori ho.\n\nHappy birthday ${n}!`,
};

export type WishSceneId = "opening" | "cake" | "memories" | "lanterns" | "letter" | "finale";

/** The reasons that say something. */
export function wishReasons(wish: WishData): string[] {
  return wish.reasons.map((reason) => reason.trim()).filter((reason) => reason.length > 0);
}

/** The wish's scenes, in order: memories only with photos, lanterns only with reasons. */
export function wishScenes(wish: WishData): WishSceneId[] {
  return [
    "opening",
    "cake",
    ...(wish.photos.length > 0 ? (["memories"] as const) : []),
    ...(wishReasons(wish).length > 0 ? (["lanterns"] as const) : []),
    "letter",
    "finale",
  ];
}

/** The letter to show: the maker's, or the Hinglish template when they wrote none. */
export function wishLetter(wish: WishData): string {
  const letter = wish.letter.trim();

  return letter.length > 0 ? letter : LETTER_TEMPLATES.hing(wish.to.trim() || "jaan");
}

/** India's offset from UTC, +5:30 all year: India keeps no daylight saving. */
const IST_OFFSET_MS = 330 * 60_000;

/**
 * When the page opens: 00:00 India time at the start of the birthday, the
 * same moment whatever time zone the phone is set to, while that is still
 * ahead (and within a year); otherwise null, and the page is open now. The
 * countdown measures to it from the phone's clock, which counts the same
 * milliseconds in every zone.
 */
export function wishUnlockAt(date: string | null, now: Date): Date | null {
  const match = date === null ? null : /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);

  if (match === null) {
    return null;
  }

  const at = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) - IST_OFFSET_MS);
  const ahead = at.getTime() - now.getTime();

  return ahead > 0 && ahead < 370 * 86_400_000 ? at : null;
}
