import { SAMPLE_PHOTOS, SAMPLE_WISH, samplePhotoSrc } from "@/lib/wish/sample";
import type { StoredWish } from "@/lib/wish/stored";
import {
  WISH_LIMITS,
  WISH_MUSIC_IDS,
  WISH_THEME_IDS,
  type WishMusicId,
  type WishThemeId,
} from "@/lib/wish/wish";

/**
 * The editor's draft (components/wish/editor/WishEditor.tsx), kept in this
 * browser so a reload, or a trip out of Instagram's browser to read the sign-in
 * code and back, loses nothing: the words in localStorage, the photos in
 * IndexedDB (a few hundred kilobytes each is too much for localStorage).
 * Every read and write is in try/catch: a browser that keeps nothing (a
 * private window, storage full) still has a working editor, it just forgets.
 *
 * A new wish is kept under one key; each saved wish being edited under its own.
 *
 * Browser only.
 */

export interface DraftPhoto {
  /** "sample:1" to "sample:3" for a drawn sample, otherwise a random id naming the picture in IndexedDB. */
  id: string;
  caption: string;
  /** Its place in storage once uploaded, or the saved wish's own path when editing; null until then. */
  path: string | null;
}

export interface WishDraft {
  v: 1;
  to: string;
  from: string;
  /** As typed; a number from 1 to 120, or empty. */
  age: string;
  /** YYYY-MM-DD, or empty. */
  date: string;
  theme: WishThemeId;
  music: WishMusicId;
  photos: DraftPhoto[];
  /** Always five boxes, some empty. */
  reasons: string[];
  letter: string;
  /** The step last open, 0 to 4. */
  step: number;
  /** The saved wish this edits, and its updated_at when the edit began; both null for a new wish. */
  wishId: string | null;
  baseUpdatedAt: string | null;
}

const NEW_KEY = "lifafa:wish-draft:new";
const DB_NAME = "lifafa-wish";
const STORE = "photos";

export function draftKey(wishId: string | null): string {
  return wishId === null ? NEW_KEY : `lifafa:wish-draft:${wishId}`;
}

export function isSamplePhoto(id: string): boolean {
  return samplePhotoSrc(id) !== null;
}

/** Five boxes from any list of reasons. */
function fiveReasons(reasons: readonly string[]): string[] {
  return Array.from({ length: WISH_LIMITS.reasons }, (_, index) => reasons[index] ?? "");
}

/** Where a new wish starts: the sample, Ayesha's 21st from Rehan. */
export function sampleDraft(): WishDraft {
  return {
    v: 1,
    to: SAMPLE_WISH.to,
    from: SAMPLE_WISH.from,
    age: String(SAMPLE_WISH.age ?? ""),
    date: "",
    theme: SAMPLE_WISH.theme,
    music: SAMPLE_WISH.music,
    photos: SAMPLE_PHOTOS.map((photo, index) => ({ id: `sample:${index + 1}`, caption: photo.caption, path: null })),
    reasons: fiveReasons(SAMPLE_WISH.reasons),
    letter: SAMPLE_WISH.letter,
    step: 0,
    wishId: null,
    baseUpdatedAt: null,
  };
}

/** A saved wish, opened for editing. */
export function draftFromStored(wishId: string, updatedAt: string, stored: StoredWish): WishDraft {
  return {
    v: 1,
    to: stored.to,
    from: stored.from,
    age: stored.age === null ? "" : String(stored.age),
    date: stored.date ?? "",
    theme: stored.theme,
    music: stored.music,
    photos: stored.photos.map((photo) =>
      isSamplePhoto(photo.path)
        ? { id: photo.path, caption: photo.caption, path: null }
        : { id: `saved:${photo.path}`, caption: photo.caption, path: photo.path },
    ),
    reasons: fiveReasons(stored.reasons),
    letter: stored.letter,
    step: 0,
    wishId,
    baseUpdatedAt: updatedAt,
  };
}

const str = (value: unknown, max: number): string => (typeof value === "string" ? value.slice(0, max) : "");

/** A kept draft, checked field by field; null when there is none or it is not one. */
export function readDraft(key: string): WishDraft | null {
  try {
    const raw = window.localStorage.getItem(key);
    const value: unknown = raw === null ? null : JSON.parse(raw);

    if (typeof value !== "object" || value === null || (value as { v?: unknown }).v !== 1) {
      return null;
    }

    const d = value as Record<string, unknown>;
    const photos = Array.isArray(d.photos) ? d.photos : [];

    return {
      v: 1,
      to: str(d.to, WISH_LIMITS.name),
      from: str(d.from, WISH_LIMITS.name),
      age: str(d.age, 3),
      date: str(d.date, 10),
      theme: WISH_THEME_IDS.includes(d.theme as WishThemeId) ? (d.theme as WishThemeId) : SAMPLE_WISH.theme,
      music: WISH_MUSIC_IDS.includes(d.music as WishMusicId) ? (d.music as WishMusicId) : SAMPLE_WISH.music,
      photos: photos.slice(0, WISH_LIMITS.photos).flatMap((photo: unknown): DraftPhoto[] => {
        const p = (typeof photo === "object" && photo !== null ? photo : {}) as Record<string, unknown>;

        return typeof p.id === "string" && p.id.length > 0 && p.id.length < 200
          ? [{ id: p.id, caption: str(p.caption, WISH_LIMITS.caption), path: typeof p.path === "string" ? p.path : null }]
          : [];
      }),
      reasons: fiveReasons(Array.isArray(d.reasons) ? d.reasons.map((reason) => str(reason, WISH_LIMITS.reason)) : []),
      letter: str(d.letter, WISH_LIMITS.letter),
      step: typeof d.step === "number" && d.step >= 0 && d.step <= 4 ? Math.floor(d.step) : 0,
      wishId: typeof d.wishId === "string" ? d.wishId : null,
      baseUpdatedAt: typeof d.baseUpdatedAt === "string" ? d.baseUpdatedAt : null,
    };
  } catch {
    return null;
  }
}

/** Keeps the draft; false when this browser would not. */
export function writeDraft(key: string, draft: WishDraft): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function clearDraft(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* Nothing kept, nothing to clear. */
  }
}

/* ── Photos, in IndexedDB ─────────────────────────────────────────────── */

let opening: Promise<IDBDatabase | null> | null = null;

function database(): Promise<IDBDatabase | null> {
  opening ??= new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, 1);

      request.onupgradeneeded = () => {
        request.result.createObjectStore(STORE);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return opening;
}

/** One request in its own transaction; null when anything fails. */
async function run<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const db = await database();

  if (db === null) {
    return null;
  }

  return new Promise((resolve) => {
    try {
      const request = act(db.transaction(STORE, mode).objectStore(STORE));

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/** Keeps a photo's picture; false when this browser would not. */
export async function putPhoto(id: string, blob: Blob): Promise<boolean> {
  return (await run("readwrite", (store) => store.put(blob, id))) !== null;
}

export async function getPhoto(id: string): Promise<Blob | null> {
  const value = await run<unknown>("readonly", (store) => store.get(id));

  return value instanceof Blob ? value : null;
}

export async function deletePhotos(ids: readonly string[]): Promise<void> {
  for (const id of ids) {
    await run("readwrite", (store) => store.delete(id));
  }
}

/* ── What is sent ─────────────────────────────────────────────────────── */

export type DraftCheck = { ok: true; wish: StoredWish } | { ok: false; error: string; step: number };

/**
 * The draft as a wish to save: every photo uploaded (or a sample) by now.
 * The server holds it to the same limits again (lib/wish/stored.ts).
 */
export function wishFromDraft(draft: WishDraft): DraftCheck {
  const to = draft.to.trim();
  const from = draft.from.trim();

  if (to.length === 0) {
    return { ok: false, error: "Pehle unka naam likho.", step: 0 };
  }

  if (from.length === 0) {
    return { ok: false, error: "Apna naam bhi likho.", step: 0 };
  }

  const ageText = draft.age.trim();
  const age = ageText === "" ? null : Number(ageText);

  if (age !== null && !(Number.isInteger(age) && age >= 1 && age <= 120)) {
    return { ok: false, error: "Umar 1 se 120 ke beech likho, ya khaali chhod do.", step: 0 };
  }

  const photos = draft.photos.map((photo) => ({ path: isSamplePhoto(photo.id) ? photo.id : photo.path, caption: photo.caption.trim() }));

  if (photos.some((photo) => photo.path === null)) {
    return { ok: false, error: "Kuch photos abhi upload nahi hui.", step: 2 };
  }

  return {
    ok: true,
    wish: {
      to,
      from,
      age,
      date: /^\d{4}-\d{2}-\d{2}$/.test(draft.date) ? draft.date : null,
      theme: draft.theme,
      music: draft.music,
      photos: photos as { path: string; caption: string }[],
      reasons: draft.reasons.map((reason) => reason.trim()).filter((reason) => reason.length > 0),
      letter: draft.letter,
    },
  };
}
