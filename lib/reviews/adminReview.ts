import {
  REVIEW_BODY_MAX_CHARS,
  REVIEW_NAME_MAX,
  REVIEW_WORDS_MAX,
  readReviewForm,
  type ReviewField,
  type ReviewForm,
  type ReviewMessages,
} from "@/lib/reviews/form";
import { isAdminSource, type AdminSource } from "@/lib/reviews/sources";

/**
 * A review the admin adds in /admin/reviews, one received on WhatsApp, in
 * person or on a phone call: the same rules as one written on /reviews
 * (lib/reviews/form.ts, in the admin's wording), plus where it came from,
 * whether its card says so, and the day it was received.
 *
 * Plain module with no server imports: the admin's form checks with it as
 * the actions do. Kept apart from form.ts so none of it ships to /reviews.
 */

/**
 * The earliest day a review can have been received: Lifafa did not exist
 * before 2026, so an earlier date is a slip of the year.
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

/** What the admin's form sends. Every field is unknown until readAdminReview says otherwise. */
export interface AdminReviewInput {
  source?: unknown;
  name?: unknown;
  rating?: unknown;
  body?: unknown;
  /** YYYY-MM-DD, the day the review was received. */
  receivedOn?: unknown;
  /** Whether the public card says where it came from ("Shared on WhatsApp"). */
  showSource?: unknown;
}

export interface AdminReview extends ReviewForm {
  source: AdminSource;
  receivedOn: string;
  showSource: boolean;
}

export type AdminReviewField = ReviewField | "source" | "receivedOn" | "showSource";

/**
 * A review the admin received, checked in the form's order: where it came
 * from (WhatsApp, in person or a phone call; never 'website'), then as a
 * written one is (100 words, no links, a rating from 0 to 5), then the day it
 * was received (a real date, not after `today` in India, not before 2026),
 * then the switch. No honeypot and no daily limit: only a signed-in admin
 * can send it.
 */
export function readAdminReview(
  input: AdminReviewInput,
  /** Today in India, YYYY-MM-DD. */
  today: string,
): { ok: true; form: AdminReview } | { ok: false; error: string; field: AdminReviewField } {
  if (!isAdminSource(input.source)) {
    return { ok: false, field: "source", error: "Please choose where you received it." };
  }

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

  if (typeof input.showSource !== "boolean") {
    return { ok: false, field: "showSource", error: "Please choose whether the website shows where it came from." };
  }

  return { ok: true, form: { ...read.form, source: input.source, receivedOn, showSource: input.showSource } };
}
