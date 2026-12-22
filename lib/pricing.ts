/**
 * What an invitation costs.
 *
 * THREE PRICES, BY TEMPLATE. A card in the AI Collection is ₹299, one in the
 * Traditions Collection ₹699 and one in the Premium Collection ₹999. Each
 * template carries its own price (`price` on TemplateConfig, in paise), and the
 * constants here are the only figures those are ever set from: these three, and
 * Sheesh Mahal's own, which is the premium price until it is decided.
 *
 * PAISE, ALWAYS, wherever arithmetic is done. Razorpay takes amounts in
 * currency subunits, the payments table stores them, and a price in rupees
 * anywhere in that path is a conversion waiting to be forgotten. Rupees are
 * for a sentence on screen and nothing else; `formatPrice` is the one place
 * the two meet.
 *
 * NOTHING HERE DECIDES WHAT A HOST IS CHARGED. That is worked out on the
 * server, at the moment an order is made, from the template the saved
 * invitation is on; see templatePricePaise in templates/registry.ts and
 * createPaymentOrder in lib/db/payments.ts. Everything that imports this file
 * to show a price is showing a label.
 *
 * No imports, on purpose: the admin's coupon form reads a price from here in
 * the browser, and must not bring the template registry with it.
 */
export const AI_PRICE_PAISE = 29900;
export const TRADITIONS_PRICE_PAISE = 69900;
export const PREMIUM_PRICE_PAISE = 99900;
/** Sheesh Mahal's own, the premium price until it is decided: change this line alone to change it. */
export const SHEESH_MAHAL_PRICE_PAISE = 99900;

/**
 * A birthday wish (/wishes): one price, whatever its look or music. Shown
 * from this line everywhere (the wish's own page, the terms, the refund
 * policy, the help answers) and charged from it by createWishPaymentOrder in
 * lib/db/payments.ts. Not an invitation, so not in LOWEST_PRICE_PAISE below.
 */
export const WISH_PRICE_PAISE = 14900;

/** The least any invitation costs: what "starting at" means. */
export const LOWEST_PRICE_PAISE = Math.min(
  AI_PRICE_PAISE,
  TRADITIONS_PRICE_PAISE,
  PREMIUM_PRICE_PAISE,
  SHEESH_MAHAL_PRICE_PAISE,
);

/**
 * The least a flat coupon is ever taken off: it does not apply to the AI
 * Collection (lib/coupons/usable.ts). What the admin's form asks whether a new
 * code makes an invitation free against; a percent code does at 100 whatever
 * the price.
 */
export const LOWEST_FLAT_COUPON_PRICE_PAISE = Math.min(
  TRADITIONS_PRICE_PAISE,
  PREMIUM_PRICE_PAISE,
  SHEESH_MAHAL_PRICE_PAISE,
);

/*
  Each formatter is built once and kept: building one is far slower than
  using one, and a page of prices (the gallery, the pricing table) asks for
  dozens.
*/
let inr: Intl.NumberFormat | null = null;
let grouped: Intl.NumberFormat | null = null;

/** Rupees, as a whole number, in India's own grouping: ₹1,499. */
export function formatInr(amount: number): string {
  inr ??= new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  });

  return inr.format(amount);
}

/**
 * A price in paise written with "Rs", for the landing page: 69900 is "Rs 699".
 *
 * The rupee sign is outside the basic Latin set the site's two fonts load
 * first, and showing it on the first screen fetches a second file of each
 * font, more than the hero's picture, on the slow connection that page is
 * built for. "Rs" is read the same way and costs nothing.
 */
export function formatPriceRs(paise: number): string {
  grouped ??= new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

  return `Rs ${grouped.format(Math.round(paise / 100))}`;
}

/** A price in paise as it is shown: 69900 is "₹699". */
export function formatPrice(paise: number): string {
  return formatInr(Math.round(paise / 100));
}
