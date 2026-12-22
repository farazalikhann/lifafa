import type { TemplateConfig } from "@/templates/types";

/** Which collection's chip is pressed at the head of /create's gallery, or All. */
export type CollectionFilter = TemplateConfig["collection"] | "all";

/**
 * The chips, in the gallery's own order. The ids are the collections' own
 * (templates' `collection`, the database, Clarity, the coupon rules) and are
 * never shown: "ai" is the Essentials Collection, by its visitors' name.
 */
export const COLLECTION_CHIPS: readonly { id: CollectionFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "premium", label: "Premium" },
  { id: "traditions", label: "Traditions" },
  { id: "ai", label: "Essentials" },
];

/**
 * The query parameter that opens the gallery with a collection's chip already
 * pressed: /create?collection=essentials, or /create?collection=ai, the link
 * the Essentials Collection's ads were made with, which keeps working. Read by
 * the server's first screen (app/create/loading.tsx and page.tsx) and by the
 * wizard alike, so all of them draw the same gallery.
 */
export const COLLECTION_PARAM = "collection";

/** Names an address may give a collection besides its id. */
const COLLECTION_ALIASES: ReadonlyMap<string, CollectionFilter> = new Map([["essentials", "ai"]]);

/** The collection an address names. All, for none or for one there is not: it is out of a URL. */
export function collectionNamed(value: string | null): CollectionFilter {
  const id = value === null ? null : (COLLECTION_ALIASES.get(value) ?? value);

  return COLLECTION_CHIPS.find((chip) => chip.id === id)?.id ?? "all";
}
