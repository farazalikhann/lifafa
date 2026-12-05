/**
 * Where a review came from (0020, 0021): written on /reviews ('website'), or
 * added by the admin in /admin/reviews from WhatsApp, in person or a phone
 * call. And what each is called: in the admin's list, and in the tag on a
 * public card when the admin leaves "Show source on website" on.
 *
 * Plain module with no server imports. The public tag is worked out on the
 * server (lib/reviews/read.ts), so a card is sent its words or nothing, never
 * the source of a review whose source is not shown.
 */

export const ADMIN_SOURCES = ["whatsapp", "in_person", "phone"] as const;

/** A review the admin added. Only these can be edited. */
export type AdminSource = (typeof ADMIN_SOURCES)[number];

export type ReviewSource = "website" | AdminSource;

/** In /admin/reviews: "Added by admin · WhatsApp", and the Source choice. */
export const SOURCE_NAMES: Record<AdminSource, string> = {
  whatsapp: "WhatsApp",
  in_person: "In person",
  phone: "Phone call",
};

/** On a public card, when show_source is on. "Added by admin" never appears on the website. */
export const SOURCE_TAGS: Record<AdminSource, string> = {
  whatsapp: "Shared on WhatsApp",
  in_person: "Shared in person",
  phone: "Shared on a call",
};

export function isAdminSource(value: unknown): value is AdminSource {
  return typeof value === "string" && (ADMIN_SOURCES as readonly string[]).includes(value);
}

/** A row's source. Anything else reads as a website review, which nothing can edit. */
export function readSource(value: unknown): ReviewSource {
  return isAdminSource(value) ? value : "website";
}
