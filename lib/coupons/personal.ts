import { randomInt } from "node:crypto";
import { cache } from "react";
import type { User } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { couponRefusal } from "@/lib/coupons/usable";
import { RAZORPAY_MINIMUM_PAISE, quoteWithCoupon } from "@/lib/coupons/quote";
import { isTestPrice } from "@/lib/checkoutPrice";
import { postgresError } from "@/lib/db/result";
import {
  PERSONAL_OFFER_LIFETIME_MS,
  PERSONAL_OFFER_PERCENT,
  isPersonalCodeFor,
  personalCode,
  personalCodeStem,
  type PersonalOfferApplied,
  type PersonalOfferBanner,
} from "@/lib/personalOffer";
import type { TemplateConfig } from "@/templates/types";
import type { CouponInsert, CouponRow } from "@/types/database";

/**
 * The personal offer on the server: made at a sign-in, and read for the pages
 * that show it. The rules that need no database are in lib/personalOffer.ts.
 *
 * THE COUPONS TABLE IS READ AND WRITTEN WITH THE SERVICE ROLE, as everywhere
 * (0010: RLS on, no policy), and only for an account the server has just
 * identified: the sign-in routes hand over the user Supabase confirmed, and the
 * pages ask their own session (getUser, which Supabase checks). Nothing from
 * the browser chooses whose code is made or read.
 *
 * BEFORE 0027 IS APPLIED there is no coupons.user_id, so every read and write
 * here fails, is logged once, and changes nothing: no code is made, no bar is
 * shown, and sign-in goes on as before.
 */

if (typeof window !== "undefined") {
  throw new Error("lib/coupons/personal.ts was imported into client code. It must only run on the server.");
}

/** Postgres's unique violation. */
const UNIQUE_VIOLATION = "23505";

/** Whether a failure is "0027 has not been applied", which is logged once and not again. */
function missingUserColumn(cause: unknown): boolean {
  const pg = postgresError(cause);

  return (
    pg !== null &&
    (pg.code === "42703" || pg.code === "PGRST204") &&
    pg.message.includes("user_id")
  );
}

let warnedMissing = false;

function warn(where: string, cause: unknown): void {
  if (missingUserColumn(cause)) {
    if (!warnedMissing) {
      warnedMissing = true;
      console.error(
        "[offer] coupons.user_id does not exist. Apply supabase/migrations/0027_signin_offer.sql. No personal offers are made or shown until then.",
      );
    }
    return;
  }

  console.error(`[offer] ${where}:`, cause);
}

/** The display name Google sign-in leaves in user_metadata, or null. */
function googleName(user: User): string | null {
  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
  const raw = metadata.full_name ?? metadata.name;

  return typeof raw === "string" && raw.trim().length > 0 ? raw.trim() : null;
}

/**
 * A code for these letters that no coupon has yet: RAHUL16 and two random
 * digits, chosen among the ones not taken. Read fresh at each try, so a code
 * taken a moment ago by someone else is not offered again. A name whose
 * hundred are all taken gets three digits, then four.
 */
async function freeCode(stem: string): Promise<string | null> {
  const admin = createAdminClient();

  const { data, error } = await admin
    .from("coupons")
    .select("code")
    /* The letters are A to Z only (personalCodeStem), so nothing in them is a wildcard. */
    .like("code", `${stem}${PERSONAL_OFFER_PERCENT}%`);

  if (error !== null) {
    warn("could not read the codes taken", error);
    return null;
  }

  const taken = new Set((data ?? []).map((row) => row.code));

  for (const digits of [2, 3, 4]) {
    const free: number[] = [];

    for (let n = 0; n < 10 ** digits; n += 1) {
      const code = personalCode(stem, n, digits);

      if (!taken.has(code) && isPersonalCodeFor(code, stem, digits)) {
        free.push(n);
      }
    }

    if (free.length > 0) {
      return personalCode(stem, free[randomInt(free.length)], digits);
    }
  }

  return null;
}

/** The account's code, whatever state it is in, or null; undefined when it could not be read. */
async function readOwnCode(userId: string): Promise<CouponRow | null | undefined> {
  const { data, error } = await createAdminClient()
    .from("coupons")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error !== null) {
    warn("could not read the account's code", error);
    return undefined;
  }

  return data;
}

/**
 * Makes this account's personal code, if it has never had one: right after a
 * successful sign-in (app/auth/callback/route.ts, app/auth/email/route.ts),
 * with the user Supabase has just confirmed. Answers whether a code was made
 * now, for Clarity's personal_offer_created; null when nothing could be done.
 *
 * ONCE PER ACCOUNT, EVER. An account with a code, live, used or ended, is
 * never given another: the code is read first, and the unique index on
 * coupons.user_id (0027) refuses a second row even when two sign-ins race.
 *
 * NEVER IN THE WAY OF THE SIGN-IN. Every failure is logged and answered with
 * null, and the routes give it a few seconds at most (withinSignIn).
 */
async function ensureSigninOffer(user: User): Promise<{ created: boolean } | null> {
  const existing = await readOwnCode(user.id);

  if (existing === undefined) {
    return null;
  }

  if (existing !== null) {
    return { created: false };
  }

  const stem = personalCodeStem(googleName(user), user.email);
  const admin = createAdminClient();

  /* A few tries: a code chosen as free can be taken by another sign-in before this one writes it. */
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const code = await freeCode(stem);

    if (code === null) {
      return null;
    }

    const row: CouponInsert = {
      code,
      type: "discount",
      discount_type: "percent",
      discount_value: PERSONAL_OFFER_PERCENT,
      max_uses: 1,
      /* One hour from this sign-in, on the server's clock; the database keeps it, so no reload or new device restarts it. */
      expires_at: new Date(Date.now() + PERSONAL_OFFER_LIFETIME_MS).toISOString(),
      is_active: true,
      user_id: user.id,
    };

    const { error } = await admin.from("coupons").insert(row);

    if (error === null) {
      console.info(`[offer] personal code ${code} made for account ${user.id}`);
      return { created: true };
    }

    const pg = postgresError(error);

    if (pg?.code !== UNIQUE_VIOLATION) {
      warn("could not make the code", error);
      return null;
    }

    /* Another sign-in of this account made it first: that one is its code. */
    if (pg.message.includes("user_id")) {
      return { created: false };
    }

    /* Otherwise the code itself was taken meanwhile: choose again. */
  }

  console.error(`[offer] no free code for ${stem} after four tries; none made for account ${user.id}`);
  return null;
}

/** How long a sign-in waits for its code to be made before going on without it. */
const SIGN_IN_WAIT_MS = 3000;

/**
 * ensureSigninOffer, as the sign-in routes call it: never throws, and never
 * holds the sign-in more than a few seconds. A code still being written when
 * the wait ends is kept, and shows on the next page that asks.
 */
export async function makeSigninOffer(user: User): Promise<{ created: boolean } | null> {
  try {
    return await Promise.race([
      ensureSigninOffer(user),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), SIGN_IN_WAIT_MS)),
    ]);
  } catch (cause: unknown) {
    console.error("[offer] the personal offer could not be made:", cause);
    return null;
  }
}

/** The signed-in account, as Supabase confirms it, once per request; null for a visitor. */
const sessionUser = cache(async (): Promise<User | null> => {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    return user;
  } catch {
    return null;
  }
});

/** The signed-in account's offer, while it is on, with its coupon row. */
interface LiveOffer {
  banner: PersonalOfferBanner;
  coupon: CouponRow;
  userId: string;
}

/**
 * The signed-in account's personal offer, while it is on, or null: for the bar
 * on /create, the dashboard and the payment step. Read once per request, on
 * the server's clock, by the same rules the preview and the order apply
 * (couponRefusal): not after its hour, not once used, not if switched off.
 *
 * A visitor with no session costs nothing here: getUser answers from the
 * cookie without asking Supabase, and the coupons table is not read.
 */
export const currentPersonalOffer = cache(async (): Promise<LiveOffer | null> => {
  const user = await sessionUser();

  if (user === null) {
    return null;
  }

  const coupon = await readOwnCode(user.id);

  if (coupon === undefined || coupon === null || coupon.expires_at === null) {
    return null;
  }

  const now = new Date();

  if (couponRefusal(coupon, now, null, null, user.id) !== null) {
    return null;
  }

  return {
    banner: {
      code: coupon.code,
      percent: coupon.discount_value,
      endsAt: coupon.expires_at,
      serverNow: now.getTime(),
    },
    coupon,
    userId: user.id,
  };
});

/** The banner alone, for the pages that only show the bar. */
export async function currentPersonalBanner(): Promise<PersonalOfferBanner | null> {
  return (await currentPersonalOffer())?.banner ?? null;
}

/**
 * The code applied to one unpaid card, as the payment step starts with it:
 * what it takes off and what is left, from the stored row and the card's price.
 * Null when it does not apply to this card (another account's card, a code the
 * rules refuse here, or a price the test-price guard would refuse).
 */
export function personalOfferOn(
  offer: LiveOffer,
  card: { eventId: string; pricePaise: number; collection: TemplateConfig["collection"] },
): PersonalOfferApplied | null {
  if (couponRefusal(offer.coupon, new Date(), card.eventId, card.collection, offer.userId) !== null) {
    return null;
  }

  const quote = quoteWithCoupon(offer.coupon, card.pricePaise);

  if (quote.finalPaise < RAZORPAY_MINIMUM_PAISE || isTestPrice(quote.finalPaise)) {
    return null;
  }

  return { code: quote.code, discountPaise: quote.discountPaise, finalPaise: quote.finalPaise };
}
