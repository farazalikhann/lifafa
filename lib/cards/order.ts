import { readManualTags, type ManualTag } from "@/lib/cards/tags";

/**
 * A design's place and tags as the admin set them in /admin/cards
 * (template_settings, 0022), and the order they make.
 *
 * Plain module with no server imports and no registry, so the home page's
 * Premium carousel can sort its slides without bringing every design's config
 * to the landing page.
 */
export interface CardSetting {
  /** 1 first within its group (Premium, or its tradition); null is unranked. */
  rank: number | null;
  tags: ManualTag[];
  hideAutoTag: boolean;
  /**
   * Its background music (bgm_track_id, 0024): a track's id, or null for none.
   * Undefined where nothing is stored, before 0024 has run: the design then
   * plays its starting default (designTrackOf in lib/bgm.ts).
   */
  music: string | null | undefined;
}

/** Every design's setting by id. Null where there are none to read: the table is missing, or the read failed. */
export type CardSettings = ReadonlyMap<string, CardSetting>;

/** template_settings rows as this build reads them: a bad rank is unranked, unknown tags are dropped. */
export function cardSettingsFrom(rows: readonly unknown[]): Map<string, CardSetting> {
  const settings = new Map<string, CardSetting>();

  for (const row of rows) {
    if (typeof row !== "object" || row === null) {
      continue;
    }

    const record = row as Record<string, unknown>;
    const { template_id: id, rank, tags, hide_auto_tag: hide } = record;

    if (typeof id !== "string") {
      continue;
    }

    settings.set(id, {
      rank: typeof rank === "number" && Number.isInteger(rank) && rank >= 1 && rank <= 999 ? rank : null,
      tags: readManualTags(tags),
      hideAutoTag: hide === true,
      /* A row read before 0024 has no such column at all. */
      music: !("bgm_track_id" in record)
        ? undefined
        : typeof record.bgm_track_id === "string"
          ? record.bgm_track_id
          : null,
    });
  }

  return settings;
}

/**
 * Items in the admin's order: ranked ones first, 1 first; then the unranked,
 * in the order they came in (the code's own). Equal ranks keep that order too.
 * With no settings, the items as they came.
 */
export function byRank<T>(
  items: readonly T[],
  idOf: (item: T) => string,
  settings: CardSettings | null,
): T[] {
  if (settings === null) {
    return [...items];
  }

  return items
    .map((item, index) => ({ item, index, rank: settings.get(idOf(item))?.rank ?? null }))
    .sort((a, b) => {
      if (a.rank !== null && b.rank !== null && a.rank !== b.rank) {
        return a.rank - b.rank;
      }

      if (a.rank === null && b.rank !== null) {
        return 1;
      }

      if (a.rank !== null && b.rank === null) {
        return -1;
      }

      return a.index - b.index;
    })
    .map(({ item }) => item);
}
