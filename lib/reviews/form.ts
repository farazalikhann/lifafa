/**
 * The review form: its limits and how a submission is read.
 *
 * Plain module with no server imports, so the form in the browser shows the
 * same limits and counts words the same way. The server action
 * (lib/reviews/actions.ts) runs readReviewForm again on whatever arrives; the
 * browser's checks are a courtesy, never the rule. The lengths are CHECKed in
 * the table too (0019_reviews.sql).
 *
 * A review the admin adds (/admin/reviews: from WhatsApp, in person or a
 * phone call) keeps the same rules and adds its source and the day it was
 * received: lib/reviews/adminReview.ts, a module of its own so that code
 * never ships to /reviews.
 */

import { REVIEW_RATING_MAX } from "@/lib/reviews/public";

export const REVIEW_NAME_MAX = 40;
export const REVIEW_WORDS_MAX = 100;
/** A ceiling on characters, so one endless "word" cannot pass the word count. */
export const REVIEW_BODY_MAX_CHARS = 1200;
/* Kept in the public reviews' small module, which the one-line reviews on the ad pages import without this one. */
export { REVIEW_RATING_MAX };

/** What the form sends. Every field is unknown until readReviewForm says otherwise. */
export interface ReviewFormInput {
  name?: unknown;
  rating?: unknown;
  body?: unknown;
  /** The honeypot. Hidden from people; a bot that fills it is ignored. */
  website?: unknown;
}

export interface ReviewForm {
  name: string;
  /** 0 to 5. */
  rating: number;
  body: string;
}

export type ReviewField = "name" | "rating" | "body";

/**
 * What readReviewForm says when a field is wrong. These speak to the writer
 * on /reviews ("your name"); lib/reviews/adminReview.ts passes the admin's
 * own ("the name") for a review they type in.
 */
export interface ReviewMessages {
  noName: string;
  longName: string;
  noBody: string;
  tooManyWords: string;
  tooLong: string;
}

const WRITER_MESSAGES: ReviewMessages = {
  noName: "Please tell us your name.",
  longName: `Your name can be at most ${REVIEW_NAME_MAX} characters.`,
  noBody: "Please write your review.",
  tooManyWords: `Please keep your review to ${REVIEW_WORDS_MAX} words.`,
  tooLong: `Your review can be at most ${REVIEW_BODY_MAX_CHARS} characters.`,
};

export type ReviewSendResult =
  | { ok: true }
  | { ok: false; error: string; field?: ReviewField };

/*
  A link, a web address or an email address: http:// or https://, www., or a
  word joined to a common ending (gmail.com, bit.ly, example.co.in). Common
  endings only, so an ordinary sentence missing the space after its full stop
  is not mistaken for one.
*/
const LINK =
  /https?:\/\/\S*|\bwww\.\S*|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|in|io|info|biz|xyz|ly|app|site|online|shop|store|link|live|top|club|ru|cn)\b/i;

/** A single line: trimmed, with any run of whitespace (newlines too) as one space. */
function oneLine(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

/** The review's text: line breaks kept (at most one blank line in a row), ends trimmed. */
export function cleanReviewBody(value: unknown): string {
  return typeof value === "string"
    ? value
        .replace(/\r\n?/g, "\n")
        .replace(/[^\S\n]+/g, " ")
        .replace(/ *\n */g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
    : "";
}

/** Words as the counter shows them: runs of anything but whitespace. */
export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed.length === 0 ? 0 : trimmed.split(/\s+/).length;
}

/** The first link in `text`, as written, or null when there is none. */
export function findLink(text: string): string | null {
  const found = LINK.exec(text);
  return found === null ? null : found[0];
}

/** A link's error, naming what was found so the writer can see what to take out. */
export function linkError(found: string): string {
  const shown = found.length > 40 ? `${found.slice(0, 40)}...` : found;
  return `Please take out "${shown}". Links and web addresses are not allowed.`;
}

/** True when the honeypot has anything in it. */
export function isHoneypotFilled(input: ReviewFormInput): boolean {
  return typeof input.website === "string" && input.website.trim().length > 0;
}

/** A whole number from 0 to 5, or null. */
export function readRating(value: unknown): number | null {
  return typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= REVIEW_RATING_MAX
    ? value
    : null;
}

/** The submission, trimmed and checked, or the first thing wrong with it. */
export function readReviewForm(
  input: ReviewFormInput,
  say: ReviewMessages = WRITER_MESSAGES,
): { ok: true; form: ReviewForm } | { ok: false; error: string; field: ReviewField } {
  const name = oneLine(input.name);
  const body = cleanReviewBody(input.body);
  const rating = readRating(input.rating);

  if (name.length === 0) {
    return { ok: false, field: "name", error: say.noName };
  }

  if (name.length > REVIEW_NAME_MAX) {
    return { ok: false, field: "name", error: say.longName };
  }

  const linkInName = findLink(name);

  if (linkInName !== null) {
    return { ok: false, field: "name", error: linkError(linkInName) };
  }

  if (rating === null) {
    return {
      ok: false,
      field: "rating",
      error: "Please choose a rating, or No stars.",
    };
  }

  if (body.length === 0) {
    return { ok: false, field: "body", error: say.noBody };
  }

  if (countWords(body) > REVIEW_WORDS_MAX) {
    return { ok: false, field: "body", error: say.tooManyWords };
  }

  if (body.length > REVIEW_BODY_MAX_CHARS) {
    return { ok: false, field: "body", error: say.tooLong };
  }

  const linkInBody = findLink(body);

  if (linkInBody !== null) {
    return { ok: false, field: "body", error: linkError(linkInBody) };
  }

  return { ok: true, form: { name, rating, body } };
}
