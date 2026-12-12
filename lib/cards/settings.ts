import type { SaleRow } from "@/lib/cards/arrange";
import { cardSettingsFrom, type CardSettings } from "@/lib/cards/order";
import { BESTSELLER_DAYS, BESTSELLER_MIN_PAISE } from "@/lib/cards/tags";
import { parseTestPriceEmails } from "@/lib/checkoutPrice";
import { postgresError } from "@/lib/db/result";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Reading what /admin/cards saves (template_settings, 0022, with each
 * design's music from 0024) and the paid orders the Bestseller tags are
 * counted from (template_sales(), 0022).
 *
 * SERVER ONLY: both go through the service role. The table has no RLS
 * policies and the function reads host emails.
 *
 * NEVER FROM NEXT'S FETCH CACHE. Every read goes through the unpatched fetch
 * Next keeps on fetch._nextOriginalFetch, for the reason in
 * lib/reviews/read.ts: through Next's fetch, a build reuses what an earlier
 * build read. The home page (static) reads here when it is built or rebuilt;
 * /admin/cards reads here on every visit; /create keeps its own cache over
 * these reads (lib/cards/gallery.ts), refreshed after each save and payment.
 *
 * NEVER BREAKS A PAGE. A table or function not created yet, or a failed
 * read, comes back as a failure the caller turns into the gallery as it was
 * before 0022.
 *
 * NEVER HOLDS A PAGE UP. /create is where the ads land and waits on these
 * reads whenever its cached copy has been emptied, so a Supabase that does
 * not answer is given READ_TIMEOUT_MS and then counted as a failed read.
 */

/** The tag on /create's cached copy of these reads (lib/cards/gallery.ts). */
export const CARDS_CACHE_TAG = "cards";

/** How long a read may take before the page goes on without it. A normal one takes a fraction of this. */
const READ_TIMEOUT_MS = 2000;

/** The fetch under Next's caching layer (or the usual one where there is none), given up after READ_TIMEOUT_MS. */
function uncachedFetch(): typeof fetch {
  const current = globalThis.fetch as typeof fetch & { _nextOriginalFetch?: typeof fetch };
  const original = current._nextOriginalFetch ?? current;

  return (input, init) => original(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(READ_TIMEOUT_MS) });
}

/** PostgREST's "no such table" / "no such function", and Postgres's own. */
function isMissing(code: string | undefined): boolean {
  return code === "PGRST205" || code === "PGRST202" || code === "42P01" || code === "42883";
}

export type Read<T> = { ok: true; data: T } | { ok: false; missing: boolean };

function failed(what: string, cause: unknown): { ok: false; missing: boolean } {
  const pg = postgresError(cause);
  const missing = isMissing(pg?.code);

  if (missing) {
    console.info(`[cards] ${what} is not there yet (0022 has not run): the gallery is as it was.`);
  } else {
    console.error(`[cards] could not read ${what}:`, pg === null ? cause : `${pg.code} ${pg.message}`);
  }

  return { ok: false, missing };
}

/** Every row of template_settings, as stored. */
export async function readSettingsRows(): Promise<Read<unknown[]>> {
  try {
    const { data, error } = await createAdminClient({ fetch: uncachedFetch() })
      .from("template_settings")
      .select("*");

    if (error !== null) {
      return failed("template_settings", error);
    }

    return { ok: true, data: data ?? [] };
  } catch (cause: unknown) {
    return failed("template_settings", cause);
  }
}

/**
 * Whether template_settings has 0024's bgm_track_id, for /admin/cards when
 * there are no rows to tell from. False for a missing column or table and a
 * failed read.
 */
export async function readMusicColumn(): Promise<boolean> {
  try {
    const { error } = await createAdminClient({ fetch: uncachedFetch() })
      .from("template_settings")
      .select("template_id, bgm_track_id")
      .limit(1);

    return error === null;
  } catch {
    return false;
  }
}

/** The admin's settings by design id, or null where they could not be read. */
export async function readCardSettings(): Promise<CardSettings | null> {
  const rows = await readSettingsRows();
  return rows.ok ? cardSettingsFrom(rows.data) : null;
}

/**
 * Paid orders per design in the last 90 days: at least ₹100 each, the test
 * accounts on TEST_PRICE_EMAILS (lib/checkoutPrice.ts) left out, counted once
 * per invitation, by the design its card is on.
 */
export async function readTemplateSales(): Promise<Read<SaleRow[]>> {
  try {
    const since = new Date(Date.now() - BESTSELLER_DAYS * 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await createAdminClient({ fetch: uncachedFetch() }).rpc("template_sales", {
      p_since: since,
      p_min_amount: BESTSELLER_MIN_PAISE,
      p_exclude_emails: [...parseTestPriceEmails(process.env.TEST_PRICE_EMAILS)],
    });

    if (error !== null) {
      return failed("template_sales()", error);
    }

    return {
      ok: true,
      data: (data ?? []).map((row) => ({
        templateId: typeof row.template_id === "string" ? row.template_id : null,
        orders: Number(row.orders),
        lastPaidAt: String(row.last_paid_at),
      })),
    };
  } catch (cause: unknown) {
    return failed("template_sales()", cause);
  }
}
