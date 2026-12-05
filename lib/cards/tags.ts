import type { TraditionId } from "@/types/occasion";

/**
 * The tags on a design's card in the /create gallery: the ones the admin
 * chooses in /admin/cards, and the automatic Bestseller ones, which nobody
 * sets by hand (lib/cards/arrange.ts counts them from paid orders).
 *
 * At most two on a card, in the panel's top corner, in this order: a
 * Bestseller tag, Our pick, then the rest in the order below. English, no
 * emoji.
 *
 * Plain module with no server imports and no registry: the gallery, the
 * admin's editor and the actions all read it.
 */

/** The tags the admin can switch on, as stored in template_settings.tags (0022). */
export const MANUAL_TAGS = ["our_pick", "new", "royal", "minimal", "floral"] as const;

export type ManualTag = (typeof MANUAL_TAGS)[number];

/** What each says on a card. */
export const MANUAL_TAG_LABELS: Readonly<Record<ManualTag, string>> = {
  our_pick: "Our pick",
  new: "New",
  royal: "Royal",
  minimal: "Minimal",
  floral: "Floral",
};

/** How many tags a card shows at most. */
export const MAX_BADGES = 2;

export function isManualTag(value: unknown): value is ManualTag {
  return typeof value === "string" && (MANUAL_TAGS as readonly string[]).includes(value);
}

/** A stored tags column as this build knows it: known tags only, each once, in MANUAL_TAGS order. */
export function readManualTags(value: unknown): ManualTag[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return MANUAL_TAGS.filter((tag) => value.includes(tag));
}

/** The Bestseller across every design. */
export const BESTSELLER = "Bestseller";

/**
 * "Hindu bestseller": what each tradition's bestseller says, short enough for
 * one line on a 360px phone's panel. Classic's designs are the "none" group.
 */
const TRADITION_NAMES: Readonly<Record<TraditionId, string>> = {
  hindu: "Hindu",
  muslim: "Nikah",
  sikh: "Sikh",
  jain: "Jain",
  buddhist: "Buddhist",
  christian: "Christian",
  none: "Classic",
};

export function traditionBestseller(tradition: TraditionId): string {
  return `${TRADITION_NAMES[tradition]} bestseller`;
}

/**
 * The automatic tags' rules. Paid orders in the last 90 days: the most across
 * every design (at least 3) is the Bestseller; the most among one
 * tradition's designs (at least 2) is that tradition's.
 */
export const BESTSELLER_DAYS = 90;
export const BESTSELLER_MIN_ORDERS = 3;
export const TRADITION_BESTSELLER_MIN_ORDERS = 2;
/** A paid order under ₹100 is a test, not a sale. In paise. */
export const BESTSELLER_MIN_PAISE = 10000;

/**
 * What a card shows: its automatic tag first (unless the admin hid it), then
 * Our pick, then the admin's other tags, at most MAX_BADGES.
 */
export function cardBadges(auto: string | null, tags: readonly ManualTag[], hideAuto: boolean): string[] {
  const chosen = readManualTags(tags).map((tag) => MANUAL_TAG_LABELS[tag]);
  return [...(auto !== null && !hideAuto ? [auto] : []), ...chosen].slice(0, MAX_BADGES);
}

/**
 * The tags the code gave designs before 0022 ("New" on each, in their
 * configs): what the gallery shows while template_settings does not exist,
 * and what 0022's seed rows hold, so the gallery looks the same either side
 * of the migration.
 */
export const TAGS_BEFORE_0022: Readonly<Record<string, readonly ManualTag[]>> = {
  "emerald-shahi": ["new"],
  "gulab-mahal": ["new"],
  mulmul: ["new"],
  "shahi-darwaza": ["new"],
  "sheesh-mahal": ["new"],
};
