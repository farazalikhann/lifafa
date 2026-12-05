"use server";

import { revalidatePath } from "next/cache";
import { adminSession } from "@/lib/admin/auth";
import { refreshReviewPages } from "@/lib/reviews/read";
import { createAdminClient } from "@/lib/supabase/admin";

/*
  ────────────────────────────────────────────────────────────────────────────
  The review list's writes: pin or unpin, hide or show, delete.

  Every export of this file is a public endpoint, so each checks the admin
  session first and does nothing without one, as app/admin/help/actions.ts
  does. Arguments are whatever crossed the wire and are checked here.

  Each change marks the home page and /reviews to be built again
  (refreshReviewPages), as well as this list.
  ────────────────────────────────────────────────────────────────────────────
*/

export type ReviewActionResult = { ok: true } | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const EXPIRED: ReviewActionResult = { ok: false, error: "Your session has expired. Sign in again." };
const INVALID: ReviewActionResult = { ok: false, error: "That review is not valid." };
const GONE: ReviewActionResult = { ok: false, error: "This review no longer exists. Reload the page." };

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
