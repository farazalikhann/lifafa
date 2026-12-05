import { dbFailure, dbSuccess, type DbResult } from "@/lib/db/result";
import type { ReviewSource } from "@/lib/reviews/form";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * The admin's list of reviews (0019, 0020): every review, hidden ones
 * included, website and WhatsApp alike, newest added first, 50 a page.
 *
 * Reads through the service role, because reviews has no RLS policies at
 * all. Every caller has already passed requireAdminSession; this module does
 * not check it again, and nothing outside /admin imports it.
 */

export const ADMIN_REVIEWS_PAGE_SIZE = 50;

export interface AdminReview {
  id: string;
  name: string;
  rating: number;
  body: string;
  isPinned: boolean;
  pinnedAt: string | null;
  isHidden: boolean;
  createdAt: string;
  source: ReviewSource;
  /** YYYY-MM-DD: the day a WhatsApp review was received (or a website one posted). */
  receivedOn: string | null;
}

export interface AdminReviewPage {
  reviews: AdminReview[];
  total: number;
  /** Zero based. */
  page: number;
  pageCount: number;
  outOfRange: boolean;
}

/** The zero-based page from ?page=, where page=1 is the first. */
export function parseReviewsPage(params: Record<string, string | string[] | undefined>): number {
  const raw = Array.isArray(params.page) ? params.page[0] : params.page;
  const parsed = Number.parseInt(raw ?? "", 10);
  return Number.isFinite(parsed) && parsed > 1 ? Math.floor(parsed) - 1 : 0;
}

export function reviewsHref(page: number): string {
  return page > 0 ? `/admin/reviews?page=${page + 1}` : "/admin/reviews";
}

export async function getAdminReviewPage(page: number): Promise<DbResult<AdminReviewPage>> {
  const from = page * ADMIN_REVIEWS_PAGE_SIZE;

  const { data, count, error } = await createAdminClient()
    .from("reviews")
    .select("id, name, rating, body, is_pinned, pinned_at, is_hidden, created_at, source, received_on", {
      count: "exact",
    })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, from + ADMIN_REVIEWS_PAGE_SIZE - 1);

  /* PostgREST answers a range past the end with 416; that is an empty page, not a failure. */
  if (error !== null && error.code !== "PGRST103") {
    return dbFailure("admin/getAdminReviewPage", error, "Could not load reviews.");
  }

  const total = count ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / ADMIN_REVIEWS_PAGE_SIZE));

  return dbSuccess({
    reviews: (data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      rating: row.rating,
      body: row.body,
      isPinned: row.is_pinned,
      pinnedAt: row.pinned_at,
      isHidden: row.is_hidden,
      createdAt: row.created_at,
      source: row.source === "whatsapp" ? "whatsapp" : "website",
      receivedOn: row.received_on,
    })),
    total,
    page,
    pageCount,
    outOfRange: page > 0 && (data ?? []).length === 0,
  });
}
