import { samplePhotoSrc } from "@/lib/wish/sample";
import {
  WISH_LIMITS,
  WISH_MUSIC_IDS,
  WISH_THEME_IDS,
  type WishData,
  type WishMusicId,
  type WishThemeId,
} from "@/lib/wish/wish";

/**
 * A wish as it is saved (wishes.data, migration 0025): WishData with each
 * photo's place in storage in place of a picture. Shared by the server, which
 * holds every save to these rules (lib/wish/actions.ts), and the editor,
 * which builds what it sends from the same shape.
 */

/** The private bucket the makers' photos go in, one folder per maker (lib/wish/actions.ts). */
export const WISH_PHOTO_BUCKET = "wish-photos";

export interface StoredWishPhoto {
  /** "<maker's user id>/<uuid>.jpg" in WISH_PHOTO_BUCKET, or "sample:<1-3>" for a drawn sample kept as it was. */
  path: string;
  caption: string;
}

export interface StoredWish {
  to: string;
  from: string;
  age: number | null;
  /** YYYY-MM-DD, or null. */
  date: string | null;
  theme: WishThemeId;
  music: WishMusicId;
  photos: StoredWishPhoto[];
  /** Only the reasons that say something. */
  reasons: string[];
  letter: string;
}

export type ParsedWish = { ok: true; wish: StoredWish } | { ok: false; error: string };

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const PHOTO_FILE = new RegExp(`^(${UUID})/(${UUID})\\.jpg$`);

/** Whether a path is one of this maker's own photo files. */
export function isOwnPhotoFile(path: string, ownerId: string): boolean {
  const match = PHOTO_FILE.exec(path);

  return match !== null && match[1] === ownerId;
}

/** Control characters out; in the letter, line breaks stay. */
function clean(value: string, keepLines: boolean): string {
  return keepLines
    ? value.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "")
    : value.replace(/[\u0000-\u001f\u007f]/g, " ");
}

/** A name: spaces run together, trimmed. */
function name(value: unknown): string {
  return typeof value === "string" ? clean(value, false).replace(/\s+/g, " ").trim() : "";
}

/** A real calendar day, written YYYY-MM-DD, between 2000 and 2100. */
export function isWishDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (match === null) {
    return false;
  }

  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const at = new Date(Date.UTC(year, month - 1, day));

  return year >= 2000 && year <= 2100 && at.getUTCMonth() === month - 1 && at.getUTCDate() === day;
}

/**
 * Holds a wish to the editor's limits. Anything that could only come from a
 * hand-made request is refused rather than mended; what an honest editor
 * sends always passes.
 */
export function parseStoredWish(raw: unknown, ownerId: string): ParsedWish {
  if (typeof raw !== "object" || raw === null) {
    return { ok: false, error: "Could not read the wish. Reload the page and try again." };
  }

  const input = raw as Record<string, unknown>;
  const to = name(input.to);
  const from = name(input.from);

  if (to.length === 0) {
    return { ok: false, error: "Write their name first (step 1)." };
  }

  if (from.length === 0) {
    return { ok: false, error: "Write your name first (step 1)." };
  }

  if (to.length > WISH_LIMITS.name || from.length > WISH_LIMITS.name) {
    return { ok: false, error: `A name can be up to ${WISH_LIMITS.name} characters.` };
  }

  const age = input.age ?? null;

  if (age !== null && !(typeof age === "number" && Number.isInteger(age) && age >= 1 && age <= 120)) {
    return { ok: false, error: "Enter an age from 1 to 120, or leave it empty." };
  }

  const date = input.date ?? null;

  if (date !== null && !(typeof date === "string" && isWishDate(date))) {
    return { ok: false, error: "The birthday date is not valid." };
  }

  if (!WISH_THEME_IDS.includes(input.theme as WishThemeId) || !WISH_MUSIC_IDS.includes(input.music as WishMusicId)) {
    return { ok: false, error: "Choose the look and music again (step 2)." };
  }

  const photos = input.photos;

  if (!Array.isArray(photos) || photos.length > WISH_LIMITS.photos) {
    return { ok: false, error: `You can add up to ${WISH_LIMITS.photos} photos.` };
  }

  const seen = new Set<string>();
  const storedPhotos: StoredWishPhoto[] = [];

  for (const photo of photos) {
    const { path, caption } = (typeof photo === "object" && photo !== null ? photo : {}) as Record<string, unknown>;
    const text = typeof caption === "string" ? clean(caption, false).trim() : null;

    if (
      typeof path !== "string" ||
      seen.has(path) ||
      !(isOwnPhotoFile(path, ownerId) || samplePhotoSrc(path) !== null) ||
      text === null ||
      text.length > WISH_LIMITS.caption
    ) {
      return { ok: false, error: "Add the photos again (step 3)." };
    }

    seen.add(path);
    storedPhotos.push({ path, caption: text });
  }

  const reasons = input.reasons;

  if (!Array.isArray(reasons) || reasons.length > WISH_LIMITS.reasons || reasons.some((reason) => typeof reason !== "string")) {
    return { ok: false, error: `You can write up to ${WISH_LIMITS.reasons} reasons.` };
  }

  const storedReasons = (reasons as string[]).map((reason) => clean(reason, false).trim()).filter((reason) => reason.length > 0);

  if (storedReasons.some((reason) => reason.length > WISH_LIMITS.reason)) {
    return { ok: false, error: `Each reason can be up to ${WISH_LIMITS.reason} characters.` };
  }

  const letter = typeof input.letter === "string" ? clean(input.letter, true).trimEnd() : null;

  if (letter === null || letter.length > WISH_LIMITS.letter) {
    return { ok: false, error: `The letter can be up to ${WISH_LIMITS.letter} characters.` };
  }

  return {
    ok: true,
    wish: {
      to,
      from,
      age: age as number | null,
      date: date as string | null,
      theme: input.theme as WishThemeId,
      music: input.music as WishMusicId,
      photos: storedPhotos,
      reasons: storedReasons,
      letter,
    },
  };
}

/**
 * A saved wish, read back from the table: the same rules, but for whoever
 * owns it, and never throwing. Null when the row does not hold a wish.
 */
export function readStoredWish(raw: unknown, ownerId: string): StoredWish | null {
  const parsed = parseStoredWish(raw, ownerId);

  return parsed.ok ? parsed.wish : null;
}

/** The wish to play, given where each stored photo can be seen; a photo with no address is left out. */
export function wishFromStored(stored: StoredWish, srcFor: (path: string) => string | null): WishData {
  return {
    ...stored,
    photos: stored.photos.flatMap((photo) => {
      const src = samplePhotoSrc(photo.path) ?? srcFor(photo.path);

      return src === null ? [] : [{ src, caption: photo.caption }];
    }),
  };
}
