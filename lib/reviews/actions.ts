"use server";

import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { requestIp } from "@/lib/admin/rateLimit";
import { istDayKey } from "@/lib/cardFormat";
import { postgresError } from "@/lib/db/result";
import {
  isHoneypotFilled,
  readReviewForm,
  type ReviewFormInput,
  type ReviewSendResult,
} from "@/lib/reviews/form";
import { REVIEWS_PAGE_SIZE, type PublicReview } from "@/lib/reviews/public";
import { getPublicReviews, refreshReviewPages } from "@/lib/reviews/read";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * The review form's post, and /reviews' "Show more".
 *
 * Every export of a "use server" module is a public endpoint. Anyone may call
 * these, so nothing they receive is trusted:
 *
 *   Every field is trimmed and checked again here (lib/reviews/form.ts),
 *   words counted again and links refused again.
 *   A filled honeypot gets "posted" and nothing is saved.
 *   2 reviews per address per 24 hours, counted in the table, so it holds
 *   across every server instance. The address is kept only as an HMAC with a
 *   server secret (ip_hash), never as itself.
 *
 * A new review is live at once (is_hidden starts false), so the post marks the
 * home page and /reviews to be built again (lib/reviews/read.ts).
 */

const TOO_MANY = "You have posted 2 reviews today. Please try again tomorrow.";
const NOT_SAVED =
  "We couldn't post your review just now. Please try again in a moment.";

const MAX_PER_ADDRESS = 2;
const WINDOW_MS = 24 * 60 * 60 * 1000;

/** No one pages this far; a cap so a crafted call cannot ask for an absurd offset. */
const MAX_OFFSET = 10_000;

/*
  An HMAC rather than a plain hash: a bare SHA-256 of an IPv4 address can be
  reversed by trying all four billion of them. Keyed with the service role
  secret, which only the server holds, under a label of its own so the value
  means nothing anywhere else. If that secret is ever rotated, the old hashes
  stop matching, which only resets everyone's daily count.
*/
function hashAddress(ip: string): string {
  const secret = process.env.SUPABASE_SECRET_KEY ?? "";
  return createHmac("sha256", secret).update(`lifafa-review-ip:${ip}`).digest("hex");
}

export async function postReview(input: ReviewFormInput): Promise<ReviewSendResult> {
  if (typeof input !== "object" || input === null) {
    return { ok: false, error: NOT_SAVED };
  }

  /* A bot: told it worked, and nothing more. Before any other work is done for it. */
  if (isHoneypotFilled(input)) {
    return { ok: true };
  }

  const read = readReviewForm(input);

  if (!read.ok) {
    return read;
  }

  const { form } = read;

  let admin: ReturnType<typeof createAdminClient>;

  try {
    admin = createAdminClient();
  } catch (cause: unknown) {
    console.error("[reviews] no admin client:", cause);
    return { ok: false, error: NOT_SAVED };
  }

  const ipHash = hashAddress(requestIp(await headers()));
  const since = new Date(Date.now() - WINDOW_MS).toISOString();

  const { count, error: countError } = await admin
    .from("reviews")
    .select("id", { count: "exact", head: true })
    .eq("ip_hash", ipHash)
    .gte("created_at", since);

  if (countError !== null) {
    const pg = postgresError(countError);
    console.error("[reviews] could not count recent reviews:", pg ?? countError);
    return { ok: false, error: NOT_SAVED };
  }

  if ((count ?? 0) >= MAX_PER_ADDRESS) {
    return { ok: false, error: TOO_MANY };
  }

  /* received_on: the day it was posted, in India, so it sorts with admin-added reviews by their day received. */
  const { error: saveError } = await admin.from("reviews").insert({
    name: form.name,
    rating: form.rating,
    body: form.body,
    ip_hash: ipHash,
    source: "website",
    received_on: istDayKey(new Date()),
  });

  if (saveError !== null) {
    const pg = postgresError(saveError);
    console.error("[reviews] could not save the review:", pg ?? saveError);
    return { ok: false, error: NOT_SAVED };
  }

  refreshReviewPages();
  return { ok: true };
}

export type MoreReviewsResult =
  | { ok: true; reviews: PublicReview[]; hasMore: boolean }
  | { ok: false; error: string };

/** The next page of visible reviews after the first `offset`, for "Show more". */
export async function moreReviews(offset: unknown): Promise<MoreReviewsResult> {
  if (
    typeof offset !== "number" ||
    !Number.isInteger(offset) ||
    offset < 0 ||
    offset > MAX_OFFSET
  ) {
    return { ok: false, error: "Could not load more reviews." };
  }

  /* One more than a page, to know whether there is another after it. */
  const reviews = await getPublicReviews(offset, REVIEWS_PAGE_SIZE + 1);

  if (reviews === null) {
    return { ok: false, error: "Could not load more reviews. Please try again." };
  }

  return {
    ok: true,
    reviews: reviews.slice(0, REVIEWS_PAGE_SIZE),
    hasMore: reviews.length > REVIEWS_PAGE_SIZE,
  };
}
