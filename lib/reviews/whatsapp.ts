import {
  REVIEW_BODY_MAX_CHARS,
  REVIEW_NAME_MAX,
  REVIEW_WORDS_MAX,
  readReviewForm,
  type ReviewField,
  type ReviewForm,
  type ReviewMessages,
} from "@/lib/reviews/form";

/**
 * A review the admin adds from WhatsApp in /admin/reviews: the same rules as
 * one written on /reviews (lib/reviews/form.ts, in the admin's wording) plus
 * the day it was received. And today's date in India, which a website review
 * is stamped with when it is posted.
 *
 * Plain module with no server imports: the admin's form checks with it as
 * the actions do. Kept apart from form.ts so none of it ships to /reviews.
 */

/**
 * The earliest day a WhatsApp review can have been received: Lifafa did not
 * exist before 2026, so an earlier date is a slip of the year.
 */
export const REVIEW_EARLIEST_RECEIVED = "2026-01-01";

/** readReviewForm's messages in the admin's words: they are entering someone else's review. */
const ADMIN_MESSAGES: ReviewMessages = {
  noName: "Please enter the name.",
  longName: `The name can be at most ${REVIEW_NAME_MAX} characters.`,
  noBody: "Please enter the review.",
  tooManyWords: `Please keep the review to ${REVIEW_WORDS_MAX} words.`,
  tooLong: `The review can be at most ${REVIEW_BODY_MAX_CHARS} characters.`,
};

/** Today in India, as YYYY-MM-DD: the received date's default and its latest. */
export function indiaToday(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Kolkata",
  }).formatToParts(now);
  const part = (type: string): string => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** A real calendar day written YYYY-MM-DD, or null. */
function readDay(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    ? value
    : null;
}

/** What the admin's form sends. Every field is unknown until readWhatsAppReview says otherwise. */
export interface WhatsAppReviewInput {
  name?: unknown;
  rating?: unknown;
  body?: unknown;
  /** YYYY-MM-DD, the day the review was received on WhatsApp. */
  receivedOn?: unknown;
}

export interface WhatsAppReview extends ReviewForm {
  receivedOn: string;
}

export type WhatsAppReviewField = ReviewField | "receivedOn";

/**
 * A review from WhatsApp, checked as a written one is (100 words, no links,
 * a rating from 0 to 5) and with the day it was received: a real date, not
 * after today in India and not before 2026. No honeypot and no daily limit:
 * only a signed-in admin can send it.
 */
export function readWhatsAppReview(
  input: WhatsAppReviewInput,
  today: string = indiaToday(),
): { ok: true; form: WhatsAppReview } | { ok: false; error: string; field: WhatsAppReviewField } {
  const read = readReviewForm(input, ADMIN_MESSAGES);

  if (!read.ok) {
    return read;
  }

  if (typeof input.receivedOn !== "string" || input.receivedOn.trim().length === 0) {
    return { ok: false, field: "receivedOn", error: "Please choose the day you received it." };
  }

  const receivedOn = readDay(input.receivedOn.trim());

  if (receivedOn === null) {
    return { ok: false, field: "receivedOn", error: "Please choose a real date." };
  }

  if (receivedOn > today) {
    return { ok: false, field: "receivedOn", error: "That date is in the future." };
  }

  if (receivedOn < REVIEW_EARLIEST_RECEIVED) {
    return { ok: false, field: "receivedOn", error: "That date is before Lifafa began. Please check the year." };
  }

  return { ok: true, form: { ...read.form, receivedOn } };
}
