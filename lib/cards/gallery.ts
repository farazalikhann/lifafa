import { cache } from "react";
import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { after } from "next/server";
import {
  arrangeGallery,
  arrangementBefore0022,
  type GalleryArrangement,
  type SaleRow,
} from "@/lib/cards/arrange";
import { fillMusicCache } from "@/lib/cards/music";
import { cardSettingsFrom } from "@/lib/cards/order";
import { CARDS_CACHE_TAG, readSettingsRows, readTemplateSales } from "@/lib/cards/settings";

/**
 * The /create gallery's arrangement (lib/cards/arrange.ts), for the page and
 * its first screen (app/create/page.tsx, app/create/loading.tsx) and the
 * editor's gallery (/dashboard/[eventId]/edit).
 *
 * /create IS DRAWN FOR EVERY VISIT (it reads its address), and it is the
 * page the ads land on, so it does not wait on Supabase each time: the two
 * reads behind it are kept in Next's data cache under CARDS_CACHE_TAG. Each
 * admin save and each successful payment refreshes it (refreshGallery
 * below); and it is read again in the background at most 10 minutes after it
 * was read, which also moves the 90 days of orders on and picks up a
 * migration run since.
 *
 * WHAT IS KEPT IS THE ROWS, NOT THE ARRANGEMENT: the settings and the order
 * counts as Supabase sent them. The order and the tags are worked out from
 * them on every visit with this build's designs, so a copy kept from an
 * earlier deploy can never leave a new design out or bring back one taken
 * away. The reads themselves go around Next's fetch cache (settings.ts), so
 * nothing older sits under this one.
 *
 * A failed read is kept too, as the gallery before 0022, until the next
 * refresh: retrying on every visit would make every visit wait on a
 * Supabase that is not answering.
 */

interface GalleryRows {
  /** template_settings as stored; null where it could not be read. */
  settings: unknown[] | null;
  /** Paid orders by design; null where they could not be counted. */
  sales: SaleRow[] | null;
}

const cachedRows = unstable_cache(
  async (): Promise<GalleryRows> => {
    const [settings, sales] = await Promise.all([readSettingsRows(), readTemplateSales()]);

    return {
      settings: settings.ok ? settings.data : null,
      sales: sales.ok ? sales.data : null,
    };
  },
  ["cards-gallery-rows-v1"],
  { tags: [CARDS_CACHE_TAG], revalidate: 600 },
);

/** Once per request, however many parts of the page ask. */
export const galleryArrangement = cache(async (): Promise<GalleryArrangement> => {
  try {
    const rows = await cachedRows();
    return arrangeGallery(rows.settings === null ? null : cardSettingsFrom(rows.settings), rows.sales);
  } catch (cause: unknown) {
    console.error("[cards] could not arrange the gallery:", cause);
    return arrangementBefore0022();
  }
});

/**
 * Empties the cached copy and fills it again straight away, here on the
 * server once the response has gone, so the next visitor to /create (an ad's
 * visitor, perhaps) finds it ready instead of waiting for the two reads. In
 * this request the emptied tag makes the read skip the old copy; the copy
 * it stores is the new one. Should the fill fail, the next visit reads, as
 * it would have anyway. The guests' copy of the designs' music
 * (lib/cards/music.ts) is under the same tag, and is filled again with it.
 */
function refreshGallery(): void {
  revalidateTag(CARDS_CACHE_TAG);
  after(async () => {
    try {
      await Promise.all([cachedRows(), fillMusicCache()]);
    } catch (cause: unknown) {
      console.error("[cards] could not fill the gallery's cache again:", cause);
    }
  });
}

/**
 * After the admin saves /admin/cards: /create's copy refreshed, and the home
 * page (its Premium carousel's order) and every demo (its design's music)
 * built again on their next visit.
 */
export function refreshAfterCardsSaved(): void {
  refreshGallery();
  revalidatePath("/");
  revalidatePath("/demo/[templateId]", "page");
  revalidatePath("/demo/nikah");
  revalidatePath("/admin/cards");
}

/** After a successful payment: the Bestseller tags counted again for /create. */
export function refreshAfterPayment(): void {
  refreshGallery();
}
