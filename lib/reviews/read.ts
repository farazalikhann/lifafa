import { revalidatePath } from "next/cache";
import { postgresError } from "@/lib/db/result";
import type { PublicReview } from "@/lib/reviews/public";
import { SOURCE_TAGS, isAdminSource } from "@/lib/reviews/sources";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * The visible reviews, for the home page's Reviews section and /reviews:
 * written on /reviews, or added by the admin from WhatsApp, in person or a
 * phone call (0020, 0021), with a tag saying so unless the admin turned it
 * off.
 *
 * SERVER ONLY: it reads through the service role, because the reviews table
 * has no RLS policies at all (0019).
 *
 * THE PAGES ARE THE CACHE. The home page and /reviews are static: this runs
 * when one is built, or rebuilt after refreshReviewPages() below marks it
 * stale (a new review, any admin change), and never per visit or from the
 * browser.
 *
 * THE READ ITSELF IS NEVER CACHED, and that takes going around Next's fetch.
 * While `next build` prerenders, Next 15 keeps every fetch without a cache
 * option in .next/cache/fetch-cache, and the next build reuses it; Vercel
 * restores that folder between builds too. Through Next's fetch (or
 * unstable_cache, which keeps the same folder) a deploy prerendered the
 * reviews as they were at the build before: a review hidden since came
 * back. cache: "no-store" would make both pages dynamic. So the read goes
 * through the unpatched fetch Next keeps on fetch._nextOriginalFetch: not
 * cached, not counted, the pages still static. Without that property (a
 * future Next) it falls back to the usual fetch, which brings back only the
 * staleness at build, never a broken page.
 *
 * NEVER BREAKS A PAGE. A failed read (the table not created yet, a network
 * fault) comes back as null: the home page's section renders nothing and
 * /reviews shows a line in place of its list. The next refresh reads again.
 *
 * EVERY COLUMN (*), not a list, so the read does not depend on 0021 having
 * run: before it there is no show_source column, which then reads as on (the
 * tag shows, as it did under 0020). ip_hash comes along and stays here; a
 * card is given only its own fields below.
 */

/**
 * Month and year in India's time: "December 2026". Takes a timestamp or a
 * bare YYYY-MM-DD (received_on), which parses as midnight UTC: still the same
 * day in India.
 */
const MONTH_YEAR = new Intl.DateTimeFormat("en-IN", {
  month: "long",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

export function reviewMonthYear(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : MONTH_YEAR.format(date);
}

/** The fetch under Next's caching layer, or the usual one where there is none. */
function uncachedFetch(): typeof fetch {
  const current = globalThis.fetch as typeof fetch & { _nextOriginalFetch?: typeof fetch };
  return current._nextOriginalFetch ?? current;
}

/** Visible reviews in the public order, or null when they could not be read. */
export async function getPublicReviews(
  offset: number,
  limit: number,
): Promise<PublicReview[] | null> {
  try {
    /*
      Pinned first, the most recently pinned first; then the rest by the day
      shown on the card, newest first (received_on: the day a WhatsApp review
      was received, the day a website review was posted), so a WhatsApp review
      added late takes its place by its date; then the time it was added. id
      last so two rows with the same times always come in the same order, and
      "Show more" neither repeats nor skips one.
    */
    const { data, error } = await createAdminClient({ fetch: uncachedFetch() })
      .from("reviews")
      .select("*")
      .eq("is_hidden", false)
      .order("is_pinned", { ascending: false })
      .order("pinned_at", { ascending: false, nullsFirst: false })
      .order("received_on", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + limit - 1);

    /* PostgREST answers a range past the end with 416; that is an empty page, not a failure. */
    if (error !== null && error.code === "PGRST103") {
      return [];
    }

    if (error !== null) {
      throw error;
    }

    return (data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      rating: row.rating,
      body: row.body,
      monthYear: reviewMonthYear(row.received_on ?? row.created_at),
      tag: isAdminSource(row.source) && row.show_source !== false ? SOURCE_TAGS[row.source] : null,
    }));
  } catch (cause: unknown) {
    const pg = postgresError(cause);
    console.error(
      "[reviews] could not read reviews:",
      pg === null ? cause : `${pg.code} ${pg.message}`,
    );
    return null;
  }
}

/** After a new review or an admin change: the home page and /reviews are built again on their next visit. */
export function refreshReviewPages(): void {
  revalidatePath("/");
  revalidatePath("/reviews");
}
