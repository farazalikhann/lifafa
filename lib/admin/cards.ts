import type { StaticImageData } from "next/image";
import {
  automaticTags,
  cardGroups,
  salesByDesign,
  type CardGroupId,
  type SaleRow,
} from "@/lib/cards/arrange";
import { byRank, cardSettingsFrom } from "@/lib/cards/order";
import { readSettingsRows, readTemplateSales, type Read } from "@/lib/cards/settings";
import { TAGS_BEFORE_0022, type ManualTag } from "@/lib/cards/tags";
import { formatPrice } from "@/lib/pricing";

/**
 * What /admin/cards shows and edits: every listed design in its group, in the
 * gallery's order, with what the admin set for it and what the paid orders
 * give it. Read fresh on every visit and after every save (never cached).
 *
 * Plain data, for the editor (components/admin/CardSettingsEditor.tsx).
 */

export interface AdminCard {
  id: string;
  name: string;
  /** "₹999". */
  priceLabel: string;
  /** Its gallery picture, for the thumbnail; null until one has been made. */
  preview: StaticImageData | null;
  tags: ManualTag[];
  hideAutoTag: boolean;
  /** Paid orders in the last 90 days (lib/cards/tags.ts says which count). */
  orders: number;
  /** The automatic tag it has earned, shown on its card unless hideAutoTag; null for none. */
  auto: string | null;
}

export interface AdminCardGroup {
  id: CardGroupId;
  label: string;
  /** In the gallery's order. */
  cards: AdminCard[];
}

export interface AdminCards {
  groups: AdminCardGroup[];
  /** template_settings could not be read: 0022 not run (missing) or a failure. The gallery is as before 0022. */
  settings: "ok" | "missing" | "failed";
  /** template_sales() could not be read: no automatic tags until it can. */
  sales: "ok" | "missing" | "failed";
}

function state(read: { ok: boolean; missing?: boolean }): "ok" | "missing" | "failed" {
  return read.ok ? "ok" : read.missing === true ? "missing" : "failed";
}

/** The editor's data from template_settings rows (as stored) and the paid orders. */
export function adminCardsFrom(rows: Read<unknown[]>, salesRead: Read<SaleRow[]>): AdminCards {
  const settings = rows.ok ? cardSettingsFrom(rows.data) : null;
  const sales = salesRead.ok ? salesByDesign(salesRead.data) : new Map();
  const auto = automaticTags(sales);

  return {
    settings: state(rows),
    sales: state(salesRead),
    groups: cardGroups().map((group) => ({
      id: group.id,
      label: group.label,
      cards: byRank(group.templates, (template) => template.id, settings).map((template) => {
        const setting = settings?.get(template.id);

        return {
          id: template.id,
          name: template.name,
          priceLabel: formatPrice(template.price),
          preview: template.preview,
          /* Without the table, the tags the gallery still shows: the code's own from before 0022. */
          tags: setting?.tags ?? (settings === null ? [...(TAGS_BEFORE_0022[template.id] ?? [])] : []),
          hideAutoTag: setting?.hideAutoTag ?? false,
          orders: sales.get(template.id)?.orders ?? 0,
          auto: auto.get(template.id) ?? null,
        };
      }),
    })),
  };
}

/** Everything /admin/cards shows, read now. */
export async function getAdminCards(): Promise<AdminCards> {
  const [rows, sales] = await Promise.all([readSettingsRows(), readTemplateSales()]);
  return adminCardsFrom(rows, sales);
}
