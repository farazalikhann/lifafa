/**
 * Replies to a birthday wish: the finale's three reactions and its reply box
 * (components/wish/scenes/FinaleScene.tsx), saved on a paid /w/<code> by
 * lib/wish/replyActions.ts into wish_replies (migration 0028), listed on the
 * maker's page (/wishes/<id>) and emailed to them (lib/wish/replyEmail.ts).
 *
 * Safe in the browser: words and limits only.
 */

/** The finale's buttons, in order: the key is what is stored, the label is what the birthday person tapped. */
export const WISH_REACTIONS = [
  { key: "dil_khush", label: "Dil khush ho gaya" },
  { key: "rula_diya", label: "Rula diya yaar" },
  { key: "best_gift", label: "Best gift ever" },
] as const;

export type WishReactionKey = (typeof WISH_REACTIONS)[number]["key"];

/** A reply box's longest message, in characters (0028 checks the same). */
export const WISH_REPLY_MAX = 200;

/** Saves allowed for one wish in WISH_REPLY_WINDOW_MS, whoever sends them. */
export const WISH_REPLY_LIMIT = 10;
export const WISH_REPLY_WINDOW_MS = 60 * 60 * 1000;

export function isWishReactionKey(value: unknown): value is WishReactionKey {
  return WISH_REACTIONS.some((reaction) => reaction.key === value);
}

export function wishReactionLabel(key: WishReactionKey): string {
  return WISH_REACTIONS.find((reaction) => reaction.key === key)?.label ?? key;
}

/**
 * What the finale does with a reaction or a reply, chosen by the page:
 *
 *   send     a paid /w/<code>: saved, and the maker told.
 *   demo     /wishes/demo: says what a real wish would do; nothing is saved.
 *   preview  the maker's previews (editor, their page, an unpaid /w): nothing saved.
 *   own      the maker on their own paid link: nothing saved, so a test tap
 *            never reaches their Replies or their inbox as if from the
 *            birthday person.
 */
export type WishReplyMode =
  | { kind: "send"; code: string }
  | { kind: "demo" }
  | { kind: "preview" }
  | { kind: "own" };

export type WishReplyResult = { ok: true } | { ok: false; error: string };

/** One reply as the maker's page lists it: the time already written out, in India time. */
export interface WishReplyItem {
  id: string;
  reaction: string | null;
  message: string | null;
  /** ISO, for <time dateTime>. */
  at: string;
  /** "22 Dec, 9:41 pm" (the year added when it is not this year's), India time. */
  when: string;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const IST_OFFSET_MS = 330 * 60 * 1000;

/** "22 Dec, 9:41 pm" in India time, written out by hand so the server and every browser agree. */
export function replyTimeIst(iso: string, now: Date = new Date()): string {
  const at = new Date(new Date(iso).getTime() + IST_OFFSET_MS);
  const today = new Date(now.getTime() + IST_OFFSET_MS);

  if (Number.isNaN(at.getTime())) {
    return "";
  }

  const hours = at.getUTCHours();
  const clock = `${hours % 12 === 0 ? 12 : hours % 12}:${String(at.getUTCMinutes()).padStart(2, "0")} ${hours < 12 ? "am" : "pm"}`;
  const year = at.getUTCFullYear() === today.getUTCFullYear() ? "" : ` ${at.getUTCFullYear()}`;

  return `${at.getUTCDate()} ${MONTHS[at.getUTCMonth()]}${year}, ${clock}`;
}
