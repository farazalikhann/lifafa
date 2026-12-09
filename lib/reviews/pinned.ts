import { cache } from "react";
import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { after } from "next/server";
import { postgresError } from "@/lib/db/result";
import type { ShortReview } from "@/lib/reviews/public";
import { DEMO_QUOTE_MAX, TICKER_QUOTE_MAX, cutQuote } from "@/lib/reviews/quote";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * The pinned reviews on the two pages the ads land on: the ticker over
 * /create's gallery and the line in a live demo's bar (/demo/<template>).
 * Only reviews the admin pinned and has not hidden, most recently pinned
 * first, as /reviews starts with them; at most PINNED_MAX.
 *
 * SERVER ONLY: read through the service role, because the reviews table has
 * no RLS policies at all (0019). The words are in the page the server sends;
 * the browser never asks for them.
 *
 * NEVER FROM NEXT'S FETCH CACHE, for the reason in lib/reviews/read.ts: a
 * build would reuse what an earlier build read, and a review unpinned since
 * would come back. The read goes through the unpatched fetch Next keeps on
 * fetch._nextOriginalFetch, given up after READ_TIMEOUT_MS so a Supabase that
 * does not answer never holds a page up; and it is tried once. The Supabase
 * client tries a failed read again three times, 1, 2 and 4 seconds apart, and
 * takes a timeout for a failure worth retrying: with a Supabase that did not
 * answer, /create waited about 15 seconds on the stand-in.
 *
 * TWO PAGES, TWO WAYS OF KEEPING IT:
 * - A demo is static: it reads here when it is built, and again when
 *   refreshPinnedReviews() below marks every demo stale.
 * - /create is drawn for every visit, and is where most ads land, so it does
 *   not wait on Supabase each time: the rows are kept in Next's data cache
 *   under PINNED_REVIEWS_TAG, emptied and filled again after every admin
 *   change, and read again at most 10 minutes after they were read. It is
 *   only ever read while a visitor's page is drawn, never while a build
 *   prerenders, so no build reuses an old copy.
 *
 * NEVER BREAKS A PAGE. A failed read is null, and null or no pinned review
 * draws no ticker and no line: no bar and no gap. On /create a failure is
 * kept like a success until the next refresh, so a Supabase that is down does
 * not make every visit wait for the timeout.
 */

/** The most the ticker and the demo line show. */
const PINNED_MAX = 10;

/** How long the read may take before the page goes on without it. A normal one takes a fraction of this. */
const READ_TIMEOUT_MS = 2000;

/** The tag on /create's cached copy. */
export const PINNED_REVIEWS_TAG = "pinned-reviews";

interface PinnedRow {
  id: string;
  name: string;
  rating: number;
  body: string;
}

/** The fetch under Next's caching layer (or the usual one where there is none), given up after READ_TIMEOUT_MS. */
function uncachedFetch(): typeof fetch {
  const current = globalThis.fetch as typeof fetch & { _nextOriginalFetch?: typeof fetch };
  const original = current._nextOriginalFetch ?? current;

  return (input, init) =>
    original(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(READ_TIMEOUT_MS) });
}

/** A row as the table holds it, or null for anything a line could not show. */
function pinnedRow(row: Record<string, unknown>): PinnedRow | null {
  const { id, name, rating, body } = row;

  if (
    typeof id !== "string" ||
    typeof name !== "string" ||
    name.trim().length === 0 ||
    typeof body !== "string" ||
    body.trim().length === 0 ||
    typeof rating !== "number" ||
    !Number.isInteger(rating) ||
    rating < 0 ||
    rating > 5
  ) {
    return null;
  }

  return { id, name: name.trim(), rating, body };
}

/** The pinned, visible reviews, most recently pinned first, or null when they could not be read. */
async function readPinnedRows(): Promise<PinnedRow[] | null> {
  try {
    /* Columns from 0019 alone, so the read works whichever later migrations have run; never ip_hash. */
    const { data, error } = await createAdminClient({ fetch: uncachedFetch() })
      .from("reviews")
      .select("id,name,rating,body")
      .eq("is_pinned", true)
      .eq("is_hidden", false)
      .order("pinned_at", { ascending: false, nullsFirst: false })
      .order("id", { ascending: false })
      .limit(PINNED_MAX)
      /* Once, so READ_TIMEOUT_MS is the whole wait (see the head of this file). */
      .retry(false);

    if (error !== null) {
      throw error;
    }

    return (data ?? []).flatMap((row: Record<string, unknown>) => {
      const kept = pinnedRow(row);
      return kept === null ? [] : [kept];
    });
  } catch (cause: unknown) {
    const pg = postgresError(cause);
    console.error(
      "[reviews] could not read the pinned reviews:",
      pg === null ? cause : `${pg.code} ${pg.message}`,
    );
    return null;
  }
}

function shortReviews(rows: PinnedRow[] | null, max: number): ShortReview[] | null {
  if (rows === null || rows.length === 0) {
    return null;
  }

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    rating: row.rating,
    quote: cutQuote(row.body, max),
  }));
}

/** /create's copy of the rows: see the head of this file. */
const cachedPinnedRows = unstable_cache(readPinnedRows, ["pinned-reviews-v1"], {
  tags: [PINNED_REVIEWS_TAG],
  revalidate: 600,
});

/**
 * The ticker's reviews on /create, or null for no ticker. Once per request,
 * so the loading screen (app/create/loading.tsx) and the page share one read.
 */
export const tickerReviews = cache(async (): Promise<ShortReview[] | null> => {
  try {
    return shortReviews(await cachedPinnedRows(), TICKER_QUOTE_MAX);
  } catch (cause: unknown) {
    console.error("[reviews] could not read the ticker's reviews:", cause);
    return null;
  }
});

/** The demo bar's reviews, read as a demo is built or rebuilt; null for no line. */
export async function demoBarReviews(): Promise<ShortReview[] | null> {
  return shortReviews(await readPinnedRows(), DEMO_QUOTE_MAX);
}

/**
 * After any admin change to a review (pin, unpin, hide, show, delete, add,
 * edit): /create's copy emptied and filled again here once the response has
 * gone, so the next visitor (an ad's, perhaps) waits for no read; every demo
 * built again on its next visit. A failed fill leaves the next visit to read,
 * as it would have anyway.
 */
export function refreshPinnedReviews(): void {
  revalidateTag(PINNED_REVIEWS_TAG);
  revalidatePath("/demo/[templateId]", "page");
  after(async () => {
    try {
      await cachedPinnedRows();
    } catch (cause: unknown) {
      console.error("[reviews] could not fill the pinned reviews' cache again:", cause);
    }
  });
}
