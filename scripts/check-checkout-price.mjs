/**
 * Checks that a checkout charges the server's own price, that a test price is
 * for allowlisted accounts only, and that a payment must match its order: for
 * an invitation, and for a birthday wish (Rs 149, percent codes only).
 *
 *   node scripts/check-checkout-price.mjs      (also run by npm run check:pixel)
 *
 * First the rules in lib/checkoutPrice.ts and lib/coupons/quote.ts, run as
 * they are (Node runs the TypeScript). Then the server code that uses them,
 * read as text: it imports Supabase and cannot run here, so this checks that
 * every place a price is decided still asks the rules.
 *
 * The browser half, that the pixel sends no InitiateCheckout or Purchase for a
 * test price, is in scripts/check-meta-pixel.mjs.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  captureRefusal,
  isTestPrice,
  mayPayTestPrice,
  parseTestPriceEmails,
  TEST_PRICE_BELOW_PAISE,
} from "../lib/checkoutPrice.ts";
import { quoteWithCoupon, RAZORPAY_MINIMUM_PAISE } from "../lib/coupons/quote.ts";
import { couponRefusal } from "../lib/coupons/usable.ts";
import { CURRENT_OFFER, formatTimeLeft, offerBanner, offerOpen } from "../lib/offers.ts";
import {
  formatOfferClock,
  isPersonalCodeFor,
  PERSONAL_OFFER_LIFETIME_MS,
  PERSONAL_OFFER_PERCENT,
  personalCode,
  personalCodeStem,
} from "../lib/personalOffer.ts";
import {
  AI_PRICE_PAISE,
  LOWEST_FLAT_COUPON_PRICE_PAISE,
  LOWEST_PRICE_PAISE,
  PREMIUM_PRICE_PAISE,
  SHEESH_MAHAL_PRICE_PAISE,
  TRADITIONS_PRICE_PAISE,
  WISH_PRICE_PAISE,
} from "../lib/pricing.ts";

/* ── The prices ─────────────────────────────────────────────────────────── */

for (const price of [AI_PRICE_PAISE, TRADITIONS_PRICE_PAISE, PREMIUM_PRICE_PAISE, SHEESH_MAHAL_PRICE_PAISE]) {
  assert.equal(isTestPrice(price), false, `the list price ${price} is a test price`);
}
assert.equal(LOWEST_PRICE_PAISE, AI_PRICE_PAISE, "\"from\" is not the AI Collection's price");
assert.ok(LOWEST_PRICE_PAISE >= TEST_PRICE_BELOW_PAISE, "an invitation costs less than a test price");
assert.ok(TEST_PRICE_BELOW_PAISE > RAZORPAY_MINIMUM_PAISE, "Rs 1 is not a test price");
assert.equal(isTestPrice(0), false, "a free code is a test price");

/* Coupons as they are stored (paise for flat, percent for percent). */
const coupon = (code, discount_type, discount_value) => ({ code, discount_type, discount_value });

const quotes = [
  /* Rs 998 off: Rs 1 on a Rs 999 card. The code behind the Rs 1 payment on 7 Nov 2026. */
  [coupon("FARAZ99", "flat", 99800), PREMIUM_PRICE_PAISE, 100, true],
  [coupon("FARAZ50", "flat", 94900), PREMIUM_PRICE_PAISE, 5000, true],
  /* A flat code a few paise short of the price is clamped up to Rs 1: a test price. */
  [coupon("NEARLY", "flat", 99850), PREMIUM_PRICE_PAISE, 100, true],
  [coupon("DIWALI10", "percent", 10), PREMIUM_PRICE_PAISE, 89910, false],
  [coupon("DIWALI10", "percent", 10), TRADITIONS_PRICE_PAISE, 62910, false],
  /* Rs 900 off a Rs 999 card is Rs 99: the lowest price an offer may make for anyone. */
  [coupon("OFFER99", "flat", 90000), PREMIUM_PRICE_PAISE, 9900, false],
  /* The whole price: free, activated without Razorpay, never a test price. */
  [coupon("FREE100", "percent", 100), PREMIUM_PRICE_PAISE, 0, false],
  /* On the lowest price a percent code leaves a real price. A flat one never gets this far (below). */
  [coupon("DIWALI10", "percent", 10), AI_PRICE_PAISE, 26910, false],
  [coupon("HALF", "percent", 50), AI_PRICE_PAISE, 14950, false],
];

for (const [row, base, finalPaise, test] of quotes) {
  const quote = quoteWithCoupon(row, base);
  assert.equal(quote.finalPaise, finalPaise, `${row.code} on ${base}`);
  assert.equal(isTestPrice(quote.finalPaise), test, `${row.code} on ${base}: test price ${!test}`);
}

console.log(`Prices: list prices are never a test price; a code leaving under ${TEST_PRICE_BELOW_PAISE} paise is one.`);

/* ── The current offer: WEDDING8, 8% off, until the end of 28 December 2026, India time ── */

/* As the admin form stores it: percent, 8; the end of that day, IST (app/admin/coupons/actions.ts). */
const wedding8 = {
  ...coupon("WEDDING8", "percent", 8),
  is_active: true,
  expires_at: new Date("2026-12-28T23:59:59+05:30").toISOString(),
  max_uses: null,
  used_count: 4000,
  event_id: null,
};
const ist = (stamp) => new Date(`${stamp}+05:30`);

assert.equal(CURRENT_OFFER.code, wedding8.code, "the offer is not WEDDING8");

/* 8% off each collection's price, rounded down to the paisa: Rs 275.08, Rs 643.08 and Rs 919.08. */
for (const [base, finalPaise] of [
  [AI_PRICE_PAISE, 27508],
  [TRADITIONS_PRICE_PAISE, 64308],
  [PREMIUM_PRICE_PAISE, 91908],
  [SHEESH_MAHAL_PRICE_PAISE, SHEESH_MAHAL_PRICE_PAISE - Math.floor((SHEESH_MAHAL_PRICE_PAISE * 8) / 100)],
]) {
  const quote = quoteWithCoupon(wedding8, base);
  assert.equal(quote.finalPaise, finalPaise, `WEDDING8 on ${base}`);
  assert.equal(quote.discountPaise, base - finalPaise);
  assert.equal(isTestPrice(quote.finalPaise), false, `WEDDING8 on ${base} is a test price`);
}
assert.deepEqual([AI_PRICE_PAISE, TRADITIONS_PRICE_PAISE, PREMIUM_PRICE_PAISE], [29900, 69900, 99900], "the list prices are not Rs 299, Rs 699 and Rs 999");

/* The offer ends when the coupon does, to the second. */
assert.equal(Date.parse(CURRENT_OFFER.endsAt), Date.parse(wedding8.expires_at), "the offer and its coupon end at different moments");

for (const [stamp, open] of [
  ["2026-12-21T10:00:00", true],
  ["2026-12-28T23:59:00", true],
  ["2026-12-28T23:59:59", false],
  ["2026-12-29T00:00:00", false],
  ["2027-01-15T12:00:00", false],
]) {
  assert.equal(offerOpen(CURRENT_OFFER, ist(stamp)), open, `the offer at ${stamp} IST`);
  /* And the coupon itself, as the preview and the order ask it, on any card. */
  for (const collection of ["ai", "traditions", "premium"]) {
    assert.equal(couponRefusal(wedding8, ist(stamp), "e1", collection), open ? null : "expired", `WEDDING8 at ${stamp} IST on ${collection}`);
  }
}

/* No usage limit: any number of uses; the other refusals still apply. */
assert.equal(couponRefusal({ ...wedding8, used_count: 1_000_000 }, ist("2026-12-24T12:00:00")), null);
assert.equal(couponRefusal({ ...wedding8, is_active: false }, ist("2026-12-24T12:00:00")), "inactive");
assert.equal(couponRefusal({ ...wedding8, max_uses: 3, used_count: 3 }, ist("2026-12-24T12:00:00")), "exhausted");
assert.equal(couponRefusal({ ...wedding8, expires_at: null }, ist("2030-01-01T00:00:00")), null, "a code with no end date ends");

/* What a page is handed: the words, the end, and the server's time at that moment. */
const handed = offerBanner(CURRENT_OFFER, ist("2026-12-22T13:44:40"));
assert.deepEqual(handed, {
  code: "WEDDING8",
  title: "Limited time offer",
  text: "Get 8% off with code WEDDING8. Ends 28 December.",
  bar: "8% off with code WEDDING8.",
  endsAt: "2026-12-28T23:59:59+05:30",
  serverNow: ist("2026-12-22T13:44:40").getTime(),
});
for (const words of [handed.title, handed.text, handed.bar]) {
  assert.ok(!/[\u2014\u2013]/.test(words) && !/\p{Extended_Pictographic}/u.test(words), `no dashes or emojis in "${words}"`);
}

/* The countdown's words. */
const left = (stamp) => Date.parse(CURRENT_OFFER.endsAt) - ist(stamp).getTime();
assert.equal(formatTimeLeft(left("2026-12-22T13:44:40"), true), "6d 10h 15m 19s");
assert.equal(formatTimeLeft(left("2026-12-22T13:44:40"), false), "6d 10h 15m");
assert.equal(formatTimeLeft(left("2026-12-28T13:59:59"), true), "10h 0m 0s");
assert.equal(formatTimeLeft(left("2026-12-28T23:15:00"), true), "44m 59s");
assert.equal(formatTimeLeft(left("2026-12-28T23:15:00"), false), "44m");
assert.equal(formatTimeLeft(left("2026-12-28T23:59:30"), false), "29s");
assert.equal(formatTimeLeft(1, true), "1s", "the last moment reads 0s");
assert.equal(formatTimeLeft(0, true), "0s");
assert.equal(formatTimeLeft(-5000, false), "0s");

console.log("WEDDING8: Rs 275.08 on Rs 299, Rs 643.08 on Rs 699 and Rs 919.08 on Rs 999, no limit; the offer and the code both end at 23:59:59 IST on 28 Dec 2026.");

/* ── A flat code is not for the AI Collection ───────────────────────────── */

const noon = ist("2026-12-20T12:00:00");
const live = { is_active: true, expires_at: null, max_uses: 1, used_count: 0, event_id: null };
const flat300 = { ...coupon("FLAT300", "flat", 30000), ...live };
const percent10 = { ...coupon("DIWALI10", "percent", 10), ...live };
assert.equal(couponRefusal(flat300, noon, "e1", "ai"), "flat_on_ai", "a flat code works on an AI Collection card");
assert.equal(couponRefusal({ ...flat300, discount_value: 100 }, noon, "e1", "ai"), "flat_on_ai", "a small flat code works on an AI Collection card");
assert.equal(couponRefusal(flat300, noon, "e1", "traditions"), null, "a flat code is refused on a Traditions card");
assert.equal(couponRefusal(flat300, noon, "e1", "premium"), null, "a flat code is refused on a Premium card");
for (const collection of ["ai", "traditions", "premium"]) {
  assert.equal(couponRefusal(percent10, noon, "e1", collection), null, `a percent code is refused on a card in ${collection}`);
}
/* A code nobody can use any more says that first. */
assert.equal(couponRefusal({ ...flat300, is_active: false }, noon, "e1", "ai"), "inactive");
assert.equal(couponRefusal({ ...flat300, used_count: 1 }, noon, "e1", "ai"), "exhausted");
assert.equal(LOWEST_FLAT_COUPON_PRICE_PAISE, TRADITIONS_PRICE_PAISE, "the admin's form asks a flat code against a card it does not work on");

console.log("AI Collection: every flat code is refused on it and every percent code works; both work on the other two.");

/* ── Who may pay a test price ───────────────────────────────────────────── */

const allowed = parseTestPriceEmails(" Owner@Example.com, tester@example.com ;");
assert.deepEqual([...allowed].sort(), ["owner@example.com", "tester@example.com"]);
assert.equal(parseTestPriceEmails(undefined).size, 0);
assert.equal(parseTestPriceEmails("").size, 0);

const confirmed = "2026-11-07T06:00:00Z";
assert.equal(mayPayTestPrice({ email: "OWNER@example.com", email_confirmed_at: confirmed }, allowed), true);
assert.equal(mayPayTestPrice({ email: "owner@example.com" }, allowed), false, "an unconfirmed email may pay a test price");
assert.equal(mayPayTestPrice({ email: "owner@example.com", email_confirmed_at: null }, allowed), false);
assert.equal(mayPayTestPrice({ email: "visitor@example.com", email_confirmed_at: confirmed }, allowed), false, "a visitor may pay a test price");
assert.equal(mayPayTestPrice({ email: "owner@example.com", email_confirmed_at: confirmed }, new Set()), false, "an empty list lets someone pay a test price");
assert.equal(mayPayTestPrice(null, allowed), false);
assert.equal(mayPayTestPrice({ email: "", email_confirmed_at: confirmed }, allowed), false);

console.log("Test prices: only a confirmed email on TEST_PRICE_EMAILS, and nobody when it is empty.");

/* ── A captured payment must match its order ────────────────────────────── */

const paid = {
  capturedPaise: PREMIUM_PRICE_PAISE,
  orderPaise: PREMIUM_PRICE_PAISE,
  discountPaise: 0,
  pricePaise: PREMIUM_PRICE_PAISE,
  hostMayPayTestPrice: false,
};

assert.equal(captureRefusal(paid), null, "a full payment is refused");
assert.equal(
  captureRefusal({ ...paid, capturedPaise: 89910, orderPaise: 89910, discountPaise: 9990 }),
  null,
  "a coupon's payment is refused",
);
assert.match(captureRefusal({ ...paid, capturedPaise: 100 }), /captured 100 paise/, "less than the order publishes");
assert.match(captureRefusal({ ...paid, capturedPaise: 100000 }), /captured 100000 paise/, "more than the order publishes");
assert.match(
  captureRefusal({ ...paid, capturedPaise: TRADITIONS_PRICE_PAISE, orderPaise: TRADITIONS_PRICE_PAISE }),
  /template now costs/,
  "a Rs 699 order publishes a Rs 999 card",
);

const testOrder = { ...paid, capturedPaise: 100, orderPaise: 100, discountPaise: 99800 };
assert.match(captureRefusal(testOrder), /test price/, "a visitor's Rs 1 payment publishes");
assert.equal(captureRefusal({ ...testOrder, hostMayPayTestPrice: true }), null, "an allowlisted Rs 1 payment is refused");
assert.match(
  captureRefusal({ ...testOrder, capturedPaise: 99900, hostMayPayTestPrice: true }),
  /captured 99900 paise/,
  "an allowlisted account skips the amount check",
);
assert.match(captureRefusal({ ...testOrder, pricePaise: null }), /test price/, "a test price for a missing event publishes");

/* An order made with WEDDING8 must have been made before it ended; paying a little after is honoured. */
const weddingOrder = {
  ...paid,
  capturedPaise: 91908,
  orderPaise: 91908,
  discountPaise: 7992,
  coupon: { code: "WEDDING8", endsAt: wedding8.expires_at },
};
assert.equal(captureRefusal({ ...weddingOrder, orderMadeAt: ist("2026-12-24T18:00:00").toISOString() }), null, "a WEDDING8 order in time is refused");
assert.equal(captureRefusal({ ...weddingOrder, orderMadeAt: ist("2026-12-28T23:58:00").toISOString() }), null, "an order made at 23:58 on the last day is refused");
assert.match(
  captureRefusal({ ...weddingOrder, orderMadeAt: ist("2026-12-29T00:05:00").toISOString() }),
  /made with WEDDING8 .* after it ended/,
  "an order made after WEDDING8 ended publishes",
);
assert.equal(captureRefusal({ ...weddingOrder, coupon: { code: "FOREVER", endsAt: null }, orderMadeAt: ist("2030-01-01T00:00:00").toISOString() }), null, "a code with no end is refused");
assert.equal(captureRefusal({ ...paid, coupon: null, orderMadeAt: ist("2030-01-01T00:00:00").toISOString() }), null, "an order with no coupon is refused");

console.log("Capture: the amount must equal the order, the order must cover the template, its coupon must not have ended when it was made, a test price must be allowed.");

/* ── The server code asks these rules ───────────────────────────────────── */

/* Block and line comments out, so a sentence about a call does not count as one. */
const source = (path) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

const payments = source("lib/db/payments.ts");
const between = (text, from, to) => {
  const start = text.indexOf(from);
  assert.ok(start >= 0, `${from} is missing`);
  const end = text.indexOf(to, start + from.length);
  return text.slice(start, end < 0 ? undefined : end);
};

/* The order takes an event id and a code, and no amount. */
const orderParams = between(payments, "export async function createPaymentOrder(", "): Promise<")
  .slice("export async function createPaymentOrder(".length)
  .split(",")
  .map((param) => param.trim().split(/[:=\s]/)[0])
  .filter(Boolean);
assert.deepEqual(orderParams, ["eventId", "rawCouponCode"], "createPaymentOrder takes something other than an event and a code");

const previewParams = between(payments, "export async function previewCoupon(", "): Promise<")
  .slice("export async function previewCoupon(".length)
  .split(",")
  .map((param) => param.trim().split(/[:=\s]/)[0])
  .filter(Boolean);
assert.deepEqual(previewParams, ["eventId", "rawCode"], "previewCoupon takes something other than an event and a code");

/* The amount Razorpay is told is the template's price, less the stored coupon. */
const order = between(payments, "export async function createPaymentOrder(", "export async function activateWithFreeCoupon(");
assert.match(order, /const amount = quote\?\.finalPaise \?\? owned\.pricePaise;/, "the order amount is not the server's price");
assert.match(order, /orders\.create\(\{\s*amount,/, "Razorpay is told some other amount");
assert.match(order, /if \(isTestPrice\(amount\) && !owned\.mayPayTestPrice\)/, "createPaymentOrder does not refuse a test price");
assert.ok(
  order.indexOf("isTestPrice(amount)") < order.indexOf("orders.create("),
  "createPaymentOrder asks Razorpay before refusing a test price",
);

const preview = between(payments, "export async function previewCoupon(", "async function requireUnpaidOwnedEvent(");
assert.match(preview, /if \(isTestPrice\(quote\.finalPaise\) && !owned\.mayPayTestPrice\)/, "previewCoupon does not refuse a test price");

assert.match(payments, /pricePaise: templatePricePaise\(event\.card_config\?\.templateId\)/, "the price is not the saved template's");
assert.match(payments, /mayPayTestPrice: accountMayPayTestPrice\(user\)/, "the allowlist is not read off the session's user");

/* Razorpay is asked for an order in one place only. */
const codeFiles = (dir) =>
  readdirSync(new URL(`../${dir}`, import.meta.url)).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(new URL(`../${path}`, import.meta.url)).isDirectory()) {
      return codeFiles(path);
    }
    return /\.(ts|tsx)$/.test(name) ? [path.replaceAll("\\", "/")] : [];
  });
const orderMakers = ["app", "lib", "components"]
  .flatMap(codeFiles)
  .filter((path) => source(path).includes("orders.create("));
assert.deepEqual(orderMakers, ["lib/db/payments.ts"], "a Razorpay order is made outside createPaymentOrder");

/* The webhook refuses on the shared rules, and the dashboard never reports a test price. */
const applyPayment = source("lib/db/applyPayment.ts");
assert.match(applyPayment, /const reason = captureRefusal\(\{/, "the webhook does not check the amount with captureRefusal");
assert.match(applyPayment, /capturedPaise,\s*orderPaise: order\.amount,/, "the webhook does not compare the capture with the order");
assert.match(applyPayment, /if \(reason !== null\) \{\s*const marked = await markUnderReview/, "a refused capture is not held for review");
assert.ok(
  applyPayment.indexOf("captureRefusal(") < applyPayment.indexOf('status: "paid"'),
  "the webhook marks a payment paid before checking it",
);
assert.match(applyPayment, /coupon,\s*orderMadeAt: order\.created_at,/, "the webhook does not check the coupon's end date");
assert.match(applyPayment, /\.from\("coupons"\)\s*\.select\("\*"\)/, "the webhook does not read the coupon's end date");
assert.match(applyPayment, /endsAt: couponRow\?\.expires_at \?\? null,[\s\S]{0,200}ownerId: couponRow\?\.user_id \?\? null,/, "the webhook does not read whose code it is");
assert.match(applyPayment, /orderMadeAt: order\.created_at,\s*hostId,\s*wish: wishId !== null,/, "the webhook does not check a personal code's account");

/* The preview and the order ask the coupon's end date through the one rule. */
const lookup = source("lib/coupons/lookup.ts");
assert.match(lookup, /couponRefusal\(coupon, new Date\(\), eventId, collection, userId\)/, "findUsableCoupon does not ask couponRefusal at this moment, about this card and account");
assert.equal((payments.match(/findUsableCoupon\(/g) ?? []).length >= 2, true, "the preview or the order does not look the code up");
for (const [name, from, to] of [
  ["previewCoupon", "export async function previewCoupon(", "async function requireUnpaidOwnedEvent("],
  ["createPaymentOrder", "export async function createPaymentOrder(", "export async function activateWithFreeCoupon("],
  ["activateWithFreeCoupon", "export async function activateWithFreeCoupon(", "function freeCouponRefusalMessage("],
]) {
  assert.match(
    between(payments, from, to),
    /findUsableCoupon\(\w+, eventId, owned\.collection, owned\.hostId\)/,
    `${name} does not check the code is still on, and for this card's collection and account`,
  );
}
assert.match(payments, /collection: getTemplate\(event\.card_config\?\.templateId\)\.collection/, "the collection is not the saved template's");

assert.match(source("lib/db/confirmedPayment.ts"), /isTestPrice\(data\.amount\)/, "the dashboard may report a test price to Meta");

/* The browser's mirror of the line is the same line. */
const mirrored = /const TEST_PRICE_BELOW_PAISE = (\d+);/.exec(source("lib/metaPixel.ts"));
assert.equal(Number(mirrored?.[1]), TEST_PRICE_BELOW_PAISE, "lib/metaPixel.ts has another test price line");

console.log("Server: the order and preview take no amount and refuse a test price; one place makes orders; the webhook and the dashboard ask the rules.");

/* ── A birthday wish: Rs 149, a percent code only, the same guards ──────── */

assert.equal(WISH_PRICE_PAISE, 14900, "a wish does not cost Rs 149");
assert.equal(isTestPrice(WISH_PRICE_PAISE), false, "a wish's price is a test price");
assert.equal(LOWEST_PRICE_PAISE, AI_PRICE_PAISE, "a wish's price became an invitation's \"from\" price");

/* A flat code is refused on a wish, a percent code works, a code made for one invitation does not. */
assert.equal(couponRefusal(flat300, noon, null, "wish"), "flat_on_wish", "a flat code works on a wish");
assert.equal(couponRefusal({ ...flat300, discount_value: 100 }, noon, null, "wish"), "flat_on_wish", "a small flat code works on a wish");
assert.equal(couponRefusal(percent10, noon, null, "wish"), null, "a percent code is refused on a wish");
assert.equal(couponRefusal({ ...percent10, event_id: "e1" }, noon, null, "wish"), "wrong_event", "one invitation's code works on a wish");
assert.equal(couponRefusal({ ...flat300, is_active: false }, noon, null, "wish"), "inactive", "a dead flat code says so first on a wish");
assert.equal(couponRefusal(wedding8, ist("2026-12-24T12:00:00"), null, "wish"), null, "WEDDING8 is refused on a wish");

/* What a percent code leaves on Rs 149, rounded down to the paisa. Over a third off is a test price. */
for (const [row, finalPaise, test] of [
  [percent10, 13410, false],
  [wedding8, 13708, false],
  [coupon("THIRD", "percent", 33), 9983, false],
  [coupon("HALF", "percent", 50), 7450, true],
]) {
  const quote = quoteWithCoupon(row, WISH_PRICE_PAISE);
  assert.equal(quote.finalPaise, finalPaise, `${row.code} on a wish`);
  assert.equal(isTestPrice(quote.finalPaise), test, `${row.code} on a wish: test price ${!test}`);
}
assert.equal(quoteWithCoupon(coupon("FREE100", "percent", 100), WISH_PRICE_PAISE).finalPaise, 0, "a full code on a wish");

/* A wish's capture: the same rule, against the wish's price. */
const wishPaid = { capturedPaise: WISH_PRICE_PAISE, orderPaise: WISH_PRICE_PAISE, discountPaise: 0, pricePaise: WISH_PRICE_PAISE, hostMayPayTestPrice: false };
assert.equal(captureRefusal(wishPaid), null, "a wish's full payment is refused");
assert.equal(captureRefusal({ ...wishPaid, capturedPaise: 13410, orderPaise: 13410, discountPaise: 1490 }), null, "a wish's coupon payment is refused");
assert.match(captureRefusal({ ...wishPaid, capturedPaise: 100 }), /captured 100 paise/, "a short payment marks a wish paid");
assert.match(captureRefusal({ ...wishPaid, capturedPaise: 7450, orderPaise: 7450, discountPaise: 7450 }), /test price/, "a visitor's test price marks a wish paid");

console.log("Wishes: Rs 149, never a test price; flat codes and single-invitation codes refused, percent codes work; over a third off is a test price.");

/* The wish's order and preview: the card's rules, in lib/db/payments.ts. */
const paramsOf = (name) =>
  between(payments, `export async function ${name}(`, "): Promise<")
    .slice(`export async function ${name}(`.length)
    .split(",")
    .map((param) => param.trim().split(/[:=\s]/)[0])
    .filter(Boolean);
assert.deepEqual(paramsOf("createWishPaymentOrder"), ["wishId", "rawCouponCode"], "createWishPaymentOrder takes something other than a wish and a code");
assert.deepEqual(paramsOf("previewWishCoupon"), ["wishId", "rawCode"], "previewWishCoupon takes something other than a wish and a code");

const wishOrder = payments.slice(payments.indexOf("export async function createWishPaymentOrder("));
assert.ok(wishOrder.length > 0 && payments.includes("export async function createWishPaymentOrder("), "createWishPaymentOrder is missing");
assert.match(wishOrder, /const amount = quote\?\.finalPaise \?\? owned\.pricePaise;/, "the wish's order amount is not the server's price");
assert.match(wishOrder, /orders\.create\(\{\s*amount,/, "Razorpay is told some other amount for a wish");
assert.match(wishOrder, /if \(amount < RAZORPAY_MINIMUM_PAISE\)/, "a wish can be made free");
assert.match(wishOrder, /if \(isTestPrice\(amount\) && !owned\.mayPayTestPrice\)/, "createWishPaymentOrder does not refuse a test price");
assert.ok(wishOrder.indexOf("isTestPrice(amount)") < wishOrder.indexOf("orders.create("), "createWishPaymentOrder asks Razorpay before refusing a test price");
assert.match(wishOrder, /wish_id: wishId,\s*razorpay_order_id: orderId,/, "the wish's order row does not name the wish");

const wishPreview = between(payments, "export async function previewWishCoupon(", "export async function createWishPaymentOrder(");
assert.match(wishPreview, /if \(isTestPrice\(quote\.finalPaise\) && !owned\.mayPayTestPrice\)/, "previewWishCoupon does not refuse a test price");
for (const [name, text] of [["previewWishCoupon", wishPreview], ["createWishPaymentOrder", wishOrder]]) {
  assert.match(text, /findUsableCoupon\(\w+, null, "wish", owned\.hostId\)/, `${name} does not check the code for a wish`);
}
assert.match(payments, /pricePaise: WISH_PRICE_PAISE,\s*mayPayTestPrice: accountMayPayTestPrice\(user\)/, "a wish's price is not the constant, or the allowlist is not read off the session");
assert.match(applyPayment, /wishId === null \? templatePricePaise\(event\?\.card_config\?\.templateId\) : WISH_PRICE_PAISE/, "the webhook does not check a wish's capture against its price");

console.log("Server, wishes: the order and preview take no amount, refuse a test price and a free code; the webhook checks a wish against Rs 149.");

/* ── The personal offer: 16% off one card, one hour from the first sign-in ── */

/* The code: first name, else the email before the @, A to Z, at most 8 letters; then 16 and two digits. */
const stems = [
  ["Rahul Sharma", "someone@example.com", "RAHUL"],
  [null, "rahul.sharma92@gmail.com", "RAHULSHA"],
  ["  Zoë   Fernandes ", null, "ZOE"],
  ["Christopherson Lee", null, "CHRISTOP"],
  ["राहुल शर्मा", "rahul@example.com", "RAHUL"],
  ["", "test@example.com", "TEST"],
  [null, "2026@example.com", "LIFAFA"],
  ["O'Brien-Smith", null, "OBRIENSM"],
];
for (const [name, email, stem] of stems) {
  assert.equal(personalCodeStem(name, email), stem, `the code's letters for ${name} / ${email}`);
}
assert.equal(PERSONAL_OFFER_PERCENT, 16, "the personal offer is not 16%");
assert.equal(PERSONAL_OFFER_LIFETIME_MS, 3_600_000, "the personal offer does not last exactly one hour");
assert.equal(personalCode("RAHUL", 42), "RAHUL1642");
assert.equal(personalCode("RAHUL", 7), "RAHUL1607");
assert.equal(personalCode("RAHUL", 7, 3), "RAHUL16007");
assert.equal(isPersonalCodeFor("RAHUL1642", "RAHUL"), true);
assert.equal(isPersonalCodeFor("RAHUL16420", "RAHUL"), false);
assert.equal(isPersonalCodeFor("RAHULS1642", "RAHUL"), false);
for (const [, , stem] of stems) {
  for (const code of [personalCode(stem, 0), personalCode(stem, 99), personalCode(stem, 999, 3)]) {
    assert.match(code, /^[A-Z0-9-]{4,32}$/, `${code} breaks 0010's code check`);
  }
}

/* The bar's clock: minutes and seconds, rounded down, so a code made just now reads 59:59. */
assert.equal(formatOfferClock(3_552_000), "59:12");
assert.equal(formatOfferClock(3_599_999), "59:59");
assert.equal(formatOfferClock(3_600_000), "1:00:00");
assert.equal(formatOfferClock(60_000), "1:00");
assert.equal(formatOfferClock(1_000), "0:01");
assert.equal(formatOfferClock(999), "0:00");

/* As the sign-in stores it (lib/coupons/personal.ts): percent 16, one use, an hour on, one account. */
const signedInAt = Date.parse("2026-12-23T10:00:00+05:30");
const personal = {
  ...coupon("RAHUL1642", "percent", PERSONAL_OFFER_PERCENT),
  is_active: true,
  max_uses: 1,
  used_count: 0,
  event_id: null,
  user_id: "u1",
  expires_at: new Date(signedInAt + PERSONAL_OFFER_LIFETIME_MS).toISOString(),
};
const at = (ms) => new Date(signedInAt + ms);

/* The amounts: Rs 251.16 on Rs 299, Rs 587.16 on Rs 699, Rs 839.16 on Rs 999. Never a test price. */
for (const [base, finalPaise] of [
  [AI_PRICE_PAISE, 25116],
  [TRADITIONS_PRICE_PAISE, 58716],
  [PREMIUM_PRICE_PAISE, 83916],
  [SHEESH_MAHAL_PRICE_PAISE, 83916],
]) {
  const quote = quoteWithCoupon(personal, base);
  assert.equal(quote.finalPaise, finalPaise, `16% on ${base}`);
  assert.equal(quote.discountPaise, base - finalPaise, `16% off ${base}`);
  assert.equal(isTestPrice(quote.finalPaise), false, `16% on ${base} is a test price`);
}

/* Its account, on every collection, for the hour; nobody else, never a wish, never after. */
for (const collection of ["ai", "traditions", "premium"]) {
  assert.equal(couponRefusal(personal, at(0), "e1", collection, "u1"), null, `the owner is refused on ${collection}`);
  assert.equal(couponRefusal(personal, at(PERSONAL_OFFER_LIFETIME_MS - 1000), "e1", collection, "u1"), null, `the owner is refused at 59:59 on ${collection}`);
  assert.equal(couponRefusal(personal, at(0), "e1", collection, "u2"), "wrong_account", `another account may use it on ${collection}`);
  assert.equal(couponRefusal(personal, at(0), "e1", collection, null), "wrong_account", `no account may use it on ${collection}`);
  assert.equal(couponRefusal(personal, at(PERSONAL_OFFER_LIFETIME_MS), "e1", collection, "u1"), "expired", `it works at the end of its hour on ${collection}`);
}
assert.equal(couponRefusal(personal, at(PERSONAL_OFFER_LIFETIME_MS), "e1", "ai", "u2"), "wrong_account", "another account is told about the time, not whose it is");
assert.equal(couponRefusal({ ...personal, used_count: 1 }, at(60_000), "e1", "ai", "u1"), "exhausted", "it works twice");
assert.equal(couponRefusal(personal, at(60_000), null, "wish", "u1"), "personal_on_wish", "it works on a birthday wish");
assert.equal(couponRefusal({ ...personal, is_active: false }, at(60_000), "e1", "ai", "u2"), "inactive");
/* Every other code is anyone's, as before: no user_id, or a null one. */
assert.equal(couponRefusal(wedding8, ist("2026-12-24T12:00:00"), "e1", "traditions", "u2"), null, "WEDDING8 became one account's");
assert.equal(couponRefusal({ ...percent10, user_id: null }, noon, "e1", "traditions", null), null, "a code for anyone needs an account");

/* At capture: an order with a personal code must be its account's, for a card. */
const personalOrder = {
  ...paid,
  capturedPaise: 58716,
  orderPaise: 58716,
  discountPaise: 11184,
  pricePaise: TRADITIONS_PRICE_PAISE,
  coupon: { code: "RAHUL1642", endsAt: personal.expires_at, ownerId: "u1" },
  orderMadeAt: at(30 * 60_000).toISOString(),
  hostId: "u1",
};
assert.equal(captureRefusal(personalOrder), null, "the owner's order in its hour is refused");
assert.match(captureRefusal({ ...personalOrder, hostId: "u2" }), /personal code for another account/, "another account's order with it publishes");
assert.match(captureRefusal({ ...personalOrder, hostId: null }), /personal code for another account/, "an order with it for a missing card publishes");
assert.match(captureRefusal({ ...personalOrder, wish: true }), /on a birthday wish/, "a wish paid with it publishes");
assert.match(
  captureRefusal({ ...personalOrder, orderMadeAt: at(PERSONAL_OFFER_LIFETIME_MS + 1000).toISOString() }),
  /after it ended/,
  "an order made with it after its hour publishes",
);
assert.equal(captureRefusal({ ...weddingOrder, orderMadeAt: ist("2026-12-24T18:00:00").toISOString(), hostId: "u2" }), null, "a code for anyone became one account's at capture");

/* Made at both sign-ins, once per account; shown only while on. */
for (const route of ["app/auth/callback/route.ts", "app/auth/email/route.ts"]) {
  const text = source(route);
  assert.match(text, /const offer = await makeSigninOffer\(data\.user\);\s*return succeed\(isNewAccount\(data\.user\), offer\?\.created === true\);/, `${route} does not make the offer after the sign-in`);
}
const personalServer = source("lib/coupons/personal.ts");
assert.match(personalServer, /discount_type: "percent",\s*discount_value: PERSONAL_OFFER_PERCENT,\s*max_uses: 1,/, "the personal code is not 16%, once");
assert.match(personalServer, /expires_at: new Date\(Date\.now\(\) \+ PERSONAL_OFFER_LIFETIME_MS\)\.toISOString\(\),/, "the personal code does not end an hour after the sign-in");
assert.match(personalServer, /user_id: user\.id,/, "the personal code is not its account's");
assert.match(personalServer, /if \(existing !== null\) \{\s*return \{ created: false \};/, "an account with a code is given another");
assert.match(personalServer, /couponRefusal\(coupon, now, null, null, user\.id\) !== null/, "the bar shows a code the rules refuse");
assert.match(source("supabase/migrations/0027_signin_offer.sql"), /create unique index if not exists coupons_user_id_key\s+on public\.coupons \(user_id\)\s+where user_id is not null;/, "0027 does not keep one code per account");

console.log("Personal offer: RAHUL1642 from the name or email; Rs 251.16 on Rs 299, Rs 587.16 on Rs 699, Rs 839.16 on Rs 999; its account only, cards only, refused after its hour at preview, order and capture; made once per account at both sign-ins.");
