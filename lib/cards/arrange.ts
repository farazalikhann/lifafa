import { designTrackOf } from "@/lib/bgm";
import { byRank, type CardSettings } from "@/lib/cards/order";
import {
  BESTSELLER,
  BESTSELLER_MIN_ORDERS,
  TAGS_BEFORE_0022,
  TRADITION_BESTSELLER_MIN_ORDERS,
  cardBadges,
  traditionBestseller,
} from "@/lib/cards/tags";
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  TEMPLATES,
  getTemplate,
  listedTemplates,
} from "@/templates/registry";
import type { TemplateConfig } from "@/templates/types";
import type { TraditionId } from "@/types/occasion";

/**
 * The /create gallery as the admin arranged it: each design's place and the
 * tags on its card, worked out on the server from template_settings (0022)
 * and the paid orders of the last 90 days, and handed to the gallery as plain
 * data (GalleryArrangement). The browser never asks for it.
 *
 * Plain module with no server imports: the wizard's gallery falls back to
 * arrangementBefore0022() where no arrangement was handed down.
 */

/** Where each design sits in /admin/cards and in the gallery: the Premium Collection, one tradition, or the AI Collection. */
export type CardGroupId = "premium" | TraditionId | "ai";

export interface CardGroup {
  id: CardGroupId;
  label: string;
  /** In the code's order (templates/registry.ts). */
  templates: readonly TemplateConfig[];
}

/**
 * The listed designs in their groups, as the gallery shows them: the Premium
 * Collection, then the Traditions Collection one tradition at a time, in the
 * order of its chips, then the AI Collection, absent while none of it is
 * listed. A tradition design is in the group of its own tradition
 * (`category`), even where it is also shown under other chips.
 */
export function cardGroups(): CardGroup[] {
  const listed = listedTemplates();
  const traditions = listed.filter((template) => template.collection === "traditions");
  const ai = listed.filter((template) => template.collection === "ai");

  return [
    {
      id: "premium",
      label: "Premium Collection",
      templates: listed.filter((template) => template.collection === "premium"),
    },
    ...CATEGORY_ORDER.map((category) => ({
      id: category,
      label: CATEGORY_LABELS[category],
      templates: traditions.filter((template) => template.category === category),
    })).filter((group) => group.templates.length > 0),
    ...(ai.length > 0 ? [{ id: "ai" as const, label: "Essentials Collection", templates: ai }] : []),
  ];
}

/** Paid orders for one design, from template_sales() (0022). */
export interface SaleRow {
  /** card_config's templateId; null for Classic, which stores none. */
  templateId: string | null;
  orders: number;
  /** ISO timestamp of the latest. */
  lastPaidAt: string;
}

export interface DesignSales {
  orders: number;
  lastPaidAt: string;
}

/**
 * Paid orders per listed design. A card names its design by templateId, and
 * one with none, or with an id this build does not know, is drawn on Classic
 * (getTemplate), so that is where it counts.
 */
export function salesByDesign(rows: readonly SaleRow[]): Map<string, DesignSales> {
  const sales = new Map<string, DesignSales>();

  for (const row of rows) {
    const template = getTemplate(row.templateId);

    if (!template.listed || !Number.isFinite(row.orders) || row.orders <= 0) {
      continue;
    }

    const current = sales.get(template.id);
    sales.set(template.id, {
      orders: (current?.orders ?? 0) + row.orders,
      lastPaidAt:
        current === undefined || row.lastPaidAt > current.lastPaidAt ? row.lastPaidAt : current.lastPaidAt,
    });
  }

  return sales;
}

/**
 * The design with the most paid orders among these, if it has at least
 * `least`. A tie goes to the one sold most recently, then to the one the code
 * lists first.
 */
function topSeller(
  templates: readonly TemplateConfig[],
  sales: ReadonlyMap<string, DesignSales>,
  least: number,
): string | null {
  let best: { id: string; orders: number; lastPaidAt: string } | null = null;

  for (const template of templates) {
    const sold = sales.get(template.id);

    if (sold === undefined || sold.orders < least) {
      continue;
    }

    if (
      best === null ||
      sold.orders > best.orders ||
      (sold.orders === best.orders && sold.lastPaidAt > best.lastPaidAt)
    ) {
      best = { id: template.id, ...sold };
    }
  }

  return best?.id ?? null;
}

/**
 * The automatic tags, by design id: "Bestseller" on the design with the most
 * paid orders of all (at least 3), and on the one with the most among each
 * tradition's designs (at least 2) that tradition's, "Hindu bestseller"
 * ("Classic bestseller" for Classic). A design that wins both shows only
 * "Bestseller". The Premium and AI Collections are for every wedding, so their
 * designs are in no tradition's count.
 */
export function automaticTags(sales: ReadonlyMap<string, DesignSales>): Map<string, string> {
  const tags = new Map<string, string>();
  const groups = cardGroups();
  const overall = topSeller(
    groups.flatMap((group) => group.templates),
    sales,
    BESTSELLER_MIN_ORDERS,
  );

  if (overall !== null) {
    tags.set(overall, BESTSELLER);
  }

  for (const group of groups) {
    if (group.id === "premium" || group.id === "ai") {
      continue;
    }

    const winner = topSeller(group.templates, sales, TRADITION_BESTSELLER_MIN_ORDERS);

    if (winner !== null && winner !== overall) {
      tags.set(winner, traditionBestseller(group.id));
    }
  }

  return tags;
}

/**
 * The gallery's arrangement, as handed to it. Plain data, so the server can
 * pass it to the page's client components.
 */
export interface GalleryArrangement {
  /** Every listed design's id, in the order the gallery shows them: Premium, each tradition, then AI. */
  order: readonly string[];
  /** The tags on each design's card, at most two, in the order shown. A design with none is absent. */
  badges: Readonly<Record<string, readonly string[]>>;
  /**
   * Each design's music, by id (lib/bgm.ts's designTrackOf), for step 3 and
   * the editor's preview. A design with none is absent. File or no file: the
   * wizard checks that itself.
   */
  music: Readonly<Record<string, string>>;
}

/**
 * What the gallery itself shows: the order and the tags, without the music.
 * What the server's first screen is handed, so the page carries the music
 * once, in the wizard's own copy.
 */
export type GalleryShown = Pick<GalleryArrangement, "order" | "badges">;

export function galleryShown(arrangement: GalleryArrangement): GalleryShown {
  return { order: arrangement.order, badges: arrangement.badges };
}

/** Every design's music, listed or not, from the admin's settings (null: none could be read). */
function designMusic(settings: CardSettings | null): Record<string, string> {
  const music: Record<string, string> = {};

  for (const template of TEMPLATES) {
    const track = designTrackOf(template.id, settings?.get(template.id)?.music);

    if (track !== null) {
      music[template.id] = track;
    }
  }

  return music;
}

/**
 * The arrangement from the admin's settings and the paid orders.
 *
 * Settings null (template_settings missing or unreadable): the gallery as it
 * was before 0022, in the code's order with its "New" tags, and no automatic
 * tags. Sales null (the count failed): the admin's order and tags, without
 * the automatic ones.
 */
export function arrangeGallery(
  settings: CardSettings | null,
  sales: readonly SaleRow[] | null,
): GalleryArrangement {
  if (settings === null) {
    return arrangementBefore0022();
  }

  const auto = sales === null ? new Map<string, string>() : automaticTags(salesByDesign(sales));
  const order: string[] = [];
  const badges: Record<string, readonly string[]> = {};

  for (const group of cardGroups()) {
    for (const template of byRank(group.templates, (entry) => entry.id, settings)) {
      order.push(template.id);
      const setting = settings.get(template.id);
      const shown = cardBadges(auto.get(template.id) ?? null, setting?.tags ?? [], setting?.hideAutoTag ?? false);

      if (shown.length > 0) {
        badges[template.id] = shown;
      }
    }
  }

  return { order, badges, music: designMusic(settings) };
}

/** The gallery as it was before 0022: the code's order, and "New" where the code had it. */
export function arrangementBefore0022(): GalleryArrangement {
  const order: string[] = [];
  const badges: Record<string, readonly string[]> = {};

  for (const group of cardGroups()) {
    for (const template of group.templates) {
      order.push(template.id);
      const shown = cardBadges(null, TAGS_BEFORE_0022[template.id] ?? [], false);

      if (shown.length > 0) {
        badges[template.id] = shown;
      }
    }
  }

  /* And every design's starting music: before 0022 there is no 0024 either. */
  return { order, badges, music: designMusic(null) };
}

/** Designs in an arrangement's order; any it does not name (none should) after, in the order they came. */
export function inArrangedOrder(
  templates: readonly TemplateConfig[],
  arrangement: Pick<GalleryArrangement, "order">,
): TemplateConfig[] {
  const place = new Map(arrangement.order.map((id, index) => [id, index]));

  return templates
    .map((template, index) => ({ template, index, at: place.get(template.id) ?? Number.MAX_SAFE_INTEGER }))
    .sort((a, b) => a.at - b.at || a.index - b.index)
    .map(({ template }) => template);
}
