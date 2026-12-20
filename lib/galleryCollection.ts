import type { TemplateConfig } from "@/templates/types";

/** Which collection's chip is pressed at the head of /create's gallery, or All. */
export type CollectionFilter = TemplateConfig["collection"] | "all";

/** The chips, in the gallery's own order. */
export const COLLECTION_CHIPS: readonly { id: CollectionFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "premium", label: "Premium" },
  { id: "traditions", label: "Traditions" },
  { id: "ai", label: "AI Collection" },
];

/**
 * The query parameter that opens the gallery with a collection's chip already
 * pressed: /create?collection=ai, the AI Collection's ad link. Read by the
 * server's first screen (app/create/loading.tsx and page.tsx) and by the
 * wizard alike, so all of them draw the same gallery.
 */
export const COLLECTION_PARAM = "collection";

/** The collection an address names. All, for none or for one there is not: it is out of a URL. */
export function collectionNamed(value: string | null): CollectionFilter {
  return COLLECTION_CHIPS.find((chip) => chip.id === value)?.id ?? "all";
}
