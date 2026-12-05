"use server";

import { revalidatePath } from "next/cache";
import { adminSession } from "@/lib/admin/auth";
import { formatIst, formatIstDate } from "@/lib/admin/format";
import { refreshReviewPages } from "@/lib/reviews/read";
import {
  readWhatsAppReview,
  type WhatsAppReview,
  type WhatsAppReviewField,
  type WhatsAppReviewInput,
} from "@/lib/reviews/whatsapp";
import { createAdminClient } from "@/lib/supabase/admin";

/*
  ────────────────────────────────────────────────────────────────────────────
  The review list's writes: pin or unpin, hide or show, delete; and a review
  received on WhatsApp, added or corrected.

  Every export of this file is a public endpoint, so each checks the admin
  session first and does nothing without one, as app/admin/help/actions.ts
  does. Arguments are whatever crossed the wire and are checked here.

  Each change marks the home page and /reviews to be built again
  (refreshReviewPages), as well as this list.

  A WhatsApp review is checked as a written one is (lib/reviews/whatsapp.ts:
  100 words, no links, a rating from 0 to 5) plus the day it was received.
  No honeypot and no daily limit: only a signed-in admin gets this far. Only
  a WhatsApp review can be edited; a review someone wrote on /reviews stays
  as they wrote it, and the update itself is limited to source = 'whatsapp'.
  ────────────────────────────────────────────────────────────────────────────
*/

export type ReviewActionResult = { ok: true } | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Failure = { ok: false; error: string };

const EXPIRED: Failure = { ok: false, error: "Your session has expired. Sign in again." };
const INVALID: Failure = { ok: false, error: "That review is not valid." };
const GONE: Failure = { ok: false, error: "This review no longer exists. Reload the page." };
const NOT_WHATSAPP: Failure = {
  ok: false,
  error: "Only a review added from WhatsApp can be edited. A review written on the website stays as it was written.",
};

/** A WhatsApp review as saved, with its received date written for the list ("02 Dec 2026", IST). */
export interface SavedWhatsAppReview extends WhatsAppReview {
  receivedLabel: string;
}

/** A new row's id and when it was added, so the list can show it at once (see AddWhatsAppReview). */
export interface AddedRow {
  id: string;
  createdAt: string;
  /** createdAt written out, IST. */
  fullDate: string;
}

export type WhatsAppReviewActionResult =
  | { ok: true; review: SavedWhatsAppReview; added?: AddedRow }
  | { ok: false; error: string; field?: WhatsAppReviewField };

function refreshAll(): void {
  refreshReviewPages();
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

export async function addWhatsAppReviewAction(input: unknown): Promise<WhatsAppReviewActionResult> {
  const session = await adminSession();

  if (session === null) {
    console.warn("[admin] addWhatsAppReviewAction called without a session.");
    return EXPIRED;
  }

  if (typeof input !== "object" || input === null) {
    return INVALID;
  }

  const read = readWhatsAppReview(input as WhatsAppReviewInput);

  if (!read.ok) {
    return read;
  }

  const { form } = read;

  /* Live at once like any review; no ip_hash, as nobody's address is involved. */
  const { data, error } = await createAdminClient()
    .from("reviews")
    .insert({
      name: form.name,
      rating: form.rating,
      body: form.body,
      source: "whatsapp",
      received_on: form.receivedOn,
      ip_hash: null,
    })
    .select("id, created_at");

  const row = data?.[0];

  if (error !== null || row === undefined) {
    console.error("[admin] could not add a WhatsApp review:", error);
    return { ok: false, error: "Could not add this review. Please try again." };
  }

  console.info(`[admin] ${session.username} added WhatsApp review ${row.id}, received ${form.receivedOn}`);
  refreshAll();
  return {
    ok: true,
    review: { ...form, receivedLabel: formatIstDate(form.receivedOn) },
    added: { id: row.id, createdAt: row.created_at, fullDate: formatIst(row.created_at) },
  };
}

export async function updateWhatsAppReviewAction(
  reviewId: unknown,
  input: unknown,
): Promise<WhatsAppReviewActionResult> {
  const session = await adminSession();

  if (session === null) {
    console.warn("[admin] updateWhatsAppReviewAction called without a session.");
    return EXPIRED;
  }

  if (typeof reviewId !== "string" || !UUID.test(reviewId) || typeof input !== "object" || input === null) {
    return INVALID;
  }

  const read = readWhatsAppReview(input as WhatsAppReviewInput);

  if (!read.ok) {
    return read;
  }

  const { form } = read;
  const admin = createAdminClient();

  /* source = 'whatsapp' in the update itself: a website review is never changed, whatever is sent. */
  const { data, error } = await admin
    .from("reviews")
    .update({ name: form.name, rating: form.rating, body: form.body, received_on: form.receivedOn })
    .eq("id", reviewId)
    .eq("source", "whatsapp")
    .select("id");

  if (error !== null) {
    console.error("[admin] could not edit a WhatsApp review:", error);
    return { ok: false, error: "Could not save this review. Please try again." };
  }

  if (data.length === 0) {
    /* Gone, or written on the website: say which. */
    const { data: found } = await admin.from("reviews").select("id").eq("id", reviewId).limit(1);
    return found !== null && found.length > 0 ? NOT_WHATSAPP : GONE;
  }

  console.info(`[admin] ${session.username} edited WhatsApp review ${reviewId}`);
  refreshAll();
  return { ok: true, review: { ...form, receivedLabel: formatIstDate(form.receivedOn) } };
}
