/**
 * The personal offer: 16% off one wedding card, for one hour from a person's
 * first sign-in, with their own code (RAHUL1642). The rules that need no
 * database, kept here so they can be checked with Node as they are.
 *
 * Made on the server right after a successful sign-in, by Google or by email
 * code, once per account, ever (lib/coupons/personal.ts, coupons.user_id in
 * supabase/migrations/0027_signin_offer.sql). It is a coupon row like any
 * other, and the server refuses it at the price preview, the order and the
 * capture once its hour is up, to any other account, and on a birthday wish
 * (lib/coupons/usable.ts, lib/checkoutPrice.ts). This file only says what the
 * code looks like and how the time left is written.
 *
 * WHERE IT SHOWS, while it is on: a slim bar over /create (every step), the
 * dashboard and the payment step (components/offers/PersonalOfferBar.tsx),
 * counting down on the server's clock as the WEDDING8 offer does; and on the
 * payment step the code is already in the coupon field, applied, with the price
 * after it (components/dashboard/CouponField.tsx). WEDDING8's banner stays
 * hidden until it ends.
 *
 * No imports, on purpose: scripts/check-checkout-price.mjs runs this file with
 * Node as it is.
 */

/** Whole percent off. Also the "16" in every code. */
export const PERSONAL_OFFER_PERCENT = 16;

/** How long the code works, from the sign-in that made it. */
export const PERSONAL_OFFER_LIFETIME_MS = 60 * 60 * 1000;

/** The most letters of the name a code carries. */
const STEM_MAX_LETTERS = 8;

/** The letters of a code for someone whose name and email have none (an address of digits only). */
const STEM_FALLBACK = "LIFAFA";

/** A name's letters, A to Z, accents taken off: "Zoë" is ZOE. */
function letters(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z]/g, "");
}

/**
 * The letters a person's code starts with: their first name from their
 * Google name, else the part of their email before the @; letters only,
 * uppercase, at most eight. "Rahul Sharma" is RAHUL; an email sign-in as
 * rahul.sharma92@gmail.com is RAHULSHA. A first name with no letters A to Z
 * (written in Devanagari, say) falls back to the email.
 */
export function personalCodeStem(
  fullName: string | null | undefined,
  email: string | null | undefined,
): string {
  const firstName = letters((fullName ?? "").trim().split(/\s+/)[0] ?? "");

  if (firstName.length > 0) {
    return firstName.slice(0, STEM_MAX_LETTERS);
  }

  const local = letters((email ?? "").split("@")[0] ?? "");

  return (local.length > 0 ? local : STEM_FALLBACK).slice(0, STEM_MAX_LETTERS);
}

/**
 * A code from its letters and its random number: RAHUL + 16 + 42. The number is
 * two digits ("07"); a name whose hundred two-digit codes are all taken gets
 * three (lib/coupons/personal.ts).
 */
export function personalCode(stem: string, suffix: number, digits = 2): string {
  return `${stem}${PERSONAL_OFFER_PERCENT}${String(suffix).padStart(digits, "0")}`;
}

/** Whether a code has the shape personalCode makes, for these letters and this many digits. */
export function isPersonalCodeFor(code: string, stem: string, digits = 2): boolean {
  return new RegExp(`^${stem}${PERSONAL_OFFER_PERCENT}\\d{${digits}}$`).test(code);
}

/**
 * The time left as the bar writes it: "59:12", minutes and seconds, or
 * "1:00:00" should it ever be an hour or more. Whole seconds rounded down, so a
 * code made a moment ago reads "59:59", not "1:00:00"; the bar is gone before
 * it would read "0:00" (hooks/useOfferCountdown.ts, useOfferLeft).
 */
export function formatOfferClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3_600);
  const m = Math.floor((total % 3_600) / 60);
  const s = String(total % 60).padStart(2, "0");

  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

/**
 * What a page is handed while a person's offer is on: their code, its percent,
 * its end, and the server's clock at that moment, so the countdown runs on the
 * server's time and not on the phone's (hooks/useOfferCountdown.ts).
 */
export interface PersonalOfferBanner {
  code: string;
  percent: number;
  endsAt: string;
  serverNow: number;
}

/**
 * The code as the payment step starts with it applied: what it takes off this
 * card and what is left to pay, worked out on the server from the coupon row
 * and the card's price (lib/coupons/personal.ts). Only for showing: the order
 * prices the code again from the database.
 */
export interface PersonalOfferApplied {
  code: string;
  discountPaise: number;
  finalPaise: number;
}
