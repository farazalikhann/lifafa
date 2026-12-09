"use server";

import { revalidatePath } from "next/cache";
import { adminSession } from "@/lib/admin/auth";
import { formatIst, formatIstDate } from "@/lib/admin/format";
import { istDayKey } from "@/lib/cardFormat";
import {
  readAdminReview,
  type AdminReview,
  type AdminReviewField,
  type AdminReviewInput,
} from "@/lib/reviews/adminReview";
import { refreshPinnedReviews } from "@/lib/reviews/pinned";
import { refreshReviewPages } from "@/lib/reviews/read";
import { isAdminSource } from "@/lib/reviews/sources";
import { createAdminClient } from "@/lib/supabase/admin";

/*
  ────────────────────────────────────────────────────────────────────────────
  The review list's writes: pin or unpin, hide or show, delete; and a review
  the admin received (on WhatsApp, in person or on a phone call), added or
  corrected.

  Every export of this file is a public endpoint, so each checks the admin
  session first and does nothing without one, as app/admin/help/actions.ts
  does. Arguments are whatever crossed the wire and are checked here.

  Each change marks the home page and /reviews to be built again
  (refreshReviewPages), as well as this list, and refreshes the pinned
  reviews on the ad landing pages: /create's ticker and every demo's bar
  (refreshPinnedReviews), since any change can add, alter or remove one.

  An admin-added review is checked as a written one is
  (lib/reviews/adminReview.ts: 100 words, no links, a rating from 0 to 5)
  plus its source, the day it was received and whether its card shows the
  source. No honeypot and no daily limit: only a signed-in admin gets this
  far. Only an admin-added review can be edited; a review someone wrote on
  /reviews stays as they wrote it, and the update itself skips any row whose
  source is 'website'.

  BEFORE 0021. Until 0021 has run, the table takes only 'website' and
  'whatsapp' and has no show_source column. Nothing here breaks: a WhatsApp
  review with its source shown saves as it did under 0020 (show_source is
  left out, which is also its default after 0021), and choosing In person,
  Phone call or hiding the source says that 0021 is needed.
  ────────────────────────────────────────────────────────────────────────────
*/

export type ReviewActionResult = { ok: true } | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Failure = { ok: false; error: string };
type FieldFailure = { ok: false; error: string; field: AdminReviewField };

const EXPIRED: Failure = { ok: false, error: "Your session has expired. Sign in again." };
const INVALID: Failure = { ok: false, error: "That review is not valid." };
const GONE: Failure = { ok: false, error: "This review no longer exists. Reload the page." };
const WEBSITE_REVIEW: Failure = {
  ok: false,
  error: "A review written on the website can't be edited. It stays as its writer wrote it.",
};
const NEEDS_0021_SOURCE: FieldFailure = {
  ok: false,
  field: "source",
  error: "In person and Phone call need migration 0021, which has not been run in Supabase yet. Choose WhatsApp for now, or run 0021 first.",
};
const NEEDS_0021_SHOW: FieldFailure = {
  ok: false,
  field: "showSource",
  error: "Hiding the source needs migration 0021, which has not been run in Supabase yet. Turn Show source on website back on for now, or run 0021 first.",
};

/** An admin-added review as saved, with its received date written for the list ("02 Dec 2026", IST). */
export interface SavedAdminReview extends AdminReview {
  receivedLabel: string;
}

/** A new row's id and when it was added, so the list can show it at once (see AddAdminReview). */
export interface AddedRow {
  id: string;
  createdAt: string;
  /** createdAt written out, IST. */
  fullDate: string;
}

export type AdminReviewActionResult =
  | { ok: true; review: SavedAdminReview; added?: AddedRow }
  | { ok: false; error: string; field?: AdminReviewField };

interface WriteError {
  code?: string;
  message?: string;
}

/** The source CHECK before 0021, which allows only 'website' and 'whatsapp'. */
function isOldSourceCheck(error: WriteError): boolean {
  return error.code === "23514" && (error.message ?? "").includes("reviews_source_check");
}

/** No show_source column yet: PostgREST's PGRST204 on a write, Postgres' 42703 on a read. */
function isMissingShowSource(error: WriteError): boolean {
  return (error.code === "PGRST204" || error.code === "42703") && (error.message ?? "").includes("show_source");
}

function saved(form: AdminReview): SavedAdminReview {
  return { ...form, receivedLabel: formatIstDate(form.receivedOn) };
}

function refreshAll(): void {
  refreshReviewPages();
  refreshPinnedReviews();
  revalidatePath("/admin/reviews");
}

export async function setReviewPinnedAction(
  reviewId: unknown,
  pinned: unknown,
): Promise<ReviewActionResult> {
  const session = await adminSession();

  if (session === null) {
    console.warn("[admin] setReviewPinnedAction called without a session.");
    return EXPIRED;
  }

  if (typeof reviewId !== "string" || !UUID.test(reviewId) || typeof pinned !== "boolean") {
    return INVALID;
  }

  /* pinned_at orders the pinned ones, the most recently pinned first; cleared on unpin. */
  const { data, error } = await createAdminClient()
    .from("reviews")
    .update({ is_pinned: pinned, pinned_at: pinned ? new Date().toISOString() : null })
    .eq("id", reviewId)
    .select("id");

  if (error !== null) {
    console.error("[admin] could not pin or unpin a review:", error);
    return { ok: false, error: "Could not update this review. Please try again." };
  }

  if (data.length === 0) {
    return GONE;
  }

  console.info(`[admin] ${session.username} ${pinned ? "pinned" : "unpinned"} review ${reviewId}`);
  refreshAll();
  return { ok: true };
}

export async function setReviewHiddenAction(
  reviewId: unknown,
  hidden: unknown,
): Promise<ReviewActionResult> {
  const session = await adminSession();

  if (session === null) {
    console.warn("[admin] setReviewHiddenAction called without a session.");
    return EXPIRED;
  }

  if (typeof reviewId !== "string" || !UUID.test(reviewId) || typeof hidden !== "boolean") {
    return INVALID;
  }

  const { data, error } = await createAdminClient()
    .from("reviews")
    .update({ is_hidden: hidden })
    .eq("id", reviewId)
    .select("id");

  if (error !== null) {
    console.error("[admin] could not hide or show a review:", error);
    return { ok: false, error: "Could not update this review. Please try again." };
  }

  if (data.length === 0) {
    return GONE;
  }

  console.info(`[admin] ${session.username} ${hidden ? "hid" : "showed"} review ${reviewId}`);
  refreshAll();
  return { ok: true };
}

export async function deleteReviewAction(reviewId: unknown): Promise<ReviewActionResult> {
  const session = await adminSession();

  if (session === null) {
    console.warn("[admin] deleteReviewAction called without a session.");
    return EXPIRED;
  }

  if (typeof reviewId !== "string" || !UUID.test(reviewId)) {
    return INVALID;
  }

  const { data, error } = await createAdminClient()
    .from("reviews")
    .delete()
    .eq("id", reviewId)
    .select("id");

  if (error !== null) {
    console.error("[admin] could not delete a review:", error);
    return { ok: false, error: "Could not delete this review. Please try again." };
  }

  if (data.length === 0) {
    return GONE;
  }

  console.info(`[admin] ${session.username} deleted review ${reviewId}`);
  refreshAll();
  return { ok: true };
}

export async function addAdminReviewAction(input: unknown): Promise<AdminReviewActionResult> {
  const session = await adminSession();

  if (session === null) {
    console.warn("[admin] addAdminReviewAction called without a session.");
    return EXPIRED;
  }

  if (typeof input !== "object" || input === null) {
    return INVALID;
  }

  const read = readAdminReview(input as AdminReviewInput, istDayKey(new Date()));

  if (!read.ok) {
    return read;
  }

  const { form } = read;

  /*
    Live at once like any review; no ip_hash, as nobody's address is involved.
    show_source only when off: on is the column's default, and leaving it out
    keeps this working before 0021 adds the column.
  */
  const { data, error } = await createAdminClient()
    .from("reviews")
    .insert({
      name: form.name,
      rating: form.rating,
      body: form.body,
      source: form.source,
      received_on: form.receivedOn,
      ip_hash: null,
      ...(form.showSource ? {} : { show_source: false }),
    })
    .select("id, created_at");

  if (error !== null && isOldSourceCheck(error)) {
    return NEEDS_0021_SOURCE;
  }

  if (error !== null && isMissingShowSource(error)) {
    return NEEDS_0021_SHOW;
  }

  const row = data?.[0];

  if (error !== null || row === undefined) {
    console.error("[admin] could not add a review:", error);
    return { ok: false, error: "Could not add this review. Please try again." };
  }

  console.info(
    `[admin] ${session.username} added review ${row.id} (${form.source}, received ${form.receivedOn}, source ${form.showSource ? "shown" : "not shown"})`,
  );
  refreshAll();
  return {
    ok: true,
    review: saved(form),
    added: { id: row.id, createdAt: row.created_at, fullDate: formatIst(row.created_at) },
  };
}

export async function updateAdminReviewAction(
  reviewId: unknown,
  input: unknown,
): Promise<AdminReviewActionResult> {
  const session = await adminSession();

  if (session === null) {
    console.warn("[admin] updateAdminReviewAction called without a session.");
    return EXPIRED;
  }

  if (typeof reviewId !== "string" || !UUID.test(reviewId) || typeof input !== "object" || input === null) {
    return INVALID;
  }

  const read = readAdminReview(input as AdminReviewInput, istDayKey(new Date()));

  if (!read.ok) {
    return read;
  }

  const { form } = read;
  const admin = createAdminClient();

  /*
    The row first: gone, or written on the website (never edited), each with
    its own answer; and whether show_source exists yet (0021), as every
    column comes back.
  */
  const { data: found, error: readError } = await admin.from("reviews").select("*").eq("id", reviewId).limit(1);

  if (readError !== null) {
    console.error("[admin] could not read a review to edit:", readError);
    return { ok: false, error: "Could not save this review. Please try again." };
  }

  const current = found[0];

  if (current === undefined) {
    return GONE;
  }

  if (!isAdminSource(current.source)) {
    return WEBSITE_REVIEW;
  }

  const hasShowSource = "show_source" in current;

  if (!hasShowSource && !form.showSource) {
    return NEEDS_0021_SHOW;
  }

  /* source <> 'website' in the update itself as well: a website review is never changed, whatever is sent. */
  const { data, error } = await admin
    .from("reviews")
    .update({
      name: form.name,
      rating: form.rating,
      body: form.body,
      received_on: form.receivedOn,
      source: form.source,
      ...(hasShowSource ? { show_source: form.showSource } : {}),
    })
    .eq("id", reviewId)
    .neq("source", "website")
    .select("id");

  if (error !== null && isOldSourceCheck(error)) {
    return NEEDS_0021_SOURCE;
  }

  if (error !== null) {
    console.error("[admin] could not edit a review:", error);
    return { ok: false, error: "Could not save this review. Please try again." };
  }

  if (data.length === 0) {
    return GONE;
  }

  console.info(`[admin] ${session.username} edited review ${reviewId}`);
  refreshAll();
  return { ok: true, review: saved(form) };
}
