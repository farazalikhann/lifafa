"use client";

import { useLayoutEffect, useRef, useState, type ReactElement } from "react";
import { useSearchParams } from "next/navigation";
import { useGalleryArrangement } from "@/components/wizard/GalleryArrangement";
import { useAdParamsHref } from "@/hooks/useAdParamsHref";
import { COLLECTION_PARAM, collectionNamed, type CollectionFilter } from "@/lib/galleryCollection";
import { viewContent } from "@/lib/metaPixel";
import type { TemplateConfig } from "@/templates/types";
import {
  TemplateGalleryView,
  type GalleryFilter,
} from "@/components/wizard/TemplateGalleryView";

/**
 * A template looked at, for the ads: its live demo opened, or chosen. Sent on
 * the tap itself, before the demo link leaves the page; lib/metaPixel.ts
 * sends it once per template per tab.
 */
export function looked(template: TemplateConfig): void {
  viewContent({
    id: template.id,
    tier: template.collection,
    pricePaise: template.price,
  });
}

/**
 * Step 1: the templates, in their collections.
 *
 * THE PREMIUM COLLECTION is first: the templates with a card of their own,
 * each made for any wedding, so it has no chips to filter by. THE TRADITIONS
 * COLLECTION follows, with a chip to a tradition and one for any occasion.
 * THE AI COLLECTION is last: plain cards at the lowest price, on a chip of its
 * own on each. While it has a design on offer, a row of chips at the head
 * of the gallery goes straight to any one collection, and an address can
 * name one (/create?collection=ai, lib/galleryCollection.ts): its chip is
 * pressed from the start.
 *
 * Each card is the template's preview (the first screen of its sample
 * invitation, at 360px), its name, its price, a link that opens the sample
 * itself, and Select. Tapping the preview opens the sample as that link does,
 * with the same ViewContent: the picture is what visitors tap. Two to a row
 * on a phone, where each is still wide enough for both buttons at 44px.
 *
 * The order and the tags on each card are the admin's (/admin/cards), handed
 * down by the page (GalleryArrangementProvider), as the server's first
 * screen drew them.
 *
 * Choosing here only says which template; what that does to the card is the
 * wizard's business (switchTemplate), which keeps every detail the host has
 * typed. On a paid invitation a template that costs more than the one it was
 * paid for is shown and cannot be chosen; the server refuses that save too.
 */
export default function TemplateGallery({
  selectedId,
  onSelect,
  paidPricePaise = null,
}: {
  /** The design chosen, or null while none is. */
  selectedId: string | null;
  onSelect: (template: TemplateConfig) => void;
  /** On a paid invitation, the price of the template it was paid on; null before payment. */
  paidPricePaise?: number | null;
}): ReactElement {
  const adHref = useAdParamsHref();
  const arrangement = useGalleryArrangement();
  const named = useSearchParams().get(COLLECTION_PARAM);
  const [collection, setCollection] = useState<CollectionFilter>(() => collectionNamed(named));
  const [filter, setFilter] = useState<GalleryFilter>("all");

  /* A chip pressed by the address can stand past the edge of a 360px screen: the row starts at it. */
  const chipsRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const row = chipsRef.current;
    const pressed = row?.querySelector<HTMLElement>('[aria-pressed="true"]');

    if (row != null && pressed != null) {
      row.scrollLeft = Math.max(0, pressed.getBoundingClientRect().right + 16 - row.getBoundingClientRect().right);
    }
    /* Once, as the gallery opens: a chip tapped is already in view. */
  }, []);

  /* Drawn by TemplateGalleryView, which the server also draws as the first screen. */
  return (
    <TemplateGalleryView
      arrangement={arrangement}
      selectedId={selectedId}
      paidPricePaise={paidPricePaise}
      collection={collection}
      onCollection={setCollection}
      chipsRef={chipsRef}
      filter={filter}
      onFilter={setFilter}
      onSelect={onSelect}
      onLooked={looked}
      demoHref={adHref}
    />
  );
}
