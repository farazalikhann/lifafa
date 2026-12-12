"use server";

import { adminSession } from "@/lib/admin/auth";
import { adminCardsFrom, type AdminCards } from "@/lib/admin/cards";
import { isBgmTrackId } from "@/lib/bgm";
import { cardGroups } from "@/lib/cards/arrange";
import { refreshAfterCardsSaved } from "@/lib/cards/gallery";
import { readTemplateSales } from "@/lib/cards/settings";
import { MANUAL_TAGS, isManualTag, type ManualTag } from "@/lib/cards/tags";
import { postgresError } from "@/lib/db/result";
import { createAdminClient } from "@/lib/supabase/admin";

/*
  ────────────────────────────────────────────────────────────────────────────
  Saving /admin/cards: the gallery's order within each group, and each
  design's tags, into template_settings (0022), and each design's background
  music (bgm_track_id, 0024), once 0024 has run.

  The one export of this file is a public endpoint with a stable id, so it
  checks the admin session first and does nothing without one, and checks
  everything it is sent as though anyone had sent it.

  THE WHOLE ARRANGEMENT AT ONCE. The editor sends every group's order and
  every design's tags, and the save is every listed design's row: its rank
  (its place in its group, 1 first), its tags and its switch. A group's order
  must name exactly the designs in that group, each once, so a stale page
  (a design added or taken away since it loaded) is refused, not half-saved.
  The music is sent for every design or for none (the page sends none while
  0024 has not run), each a library track's id (lib/bgm.ts) or null for none.

  What comes back is what was stored, read back from the save, with the paid
  orders counted again: the editor shows that, not what it sent.
  ────────────────────────────────────────────────────────────────────────────
*/

export type SaveCardsResult = { ok: true; cards: AdminCards; savedAt: string } | { ok: false; error: string };

const EXPIRED: SaveCardsResult = { ok: false, error: "Your session has expired. Sign in again." };
const STALE: SaveCardsResult = {
  ok: false,
  error: "The designs have changed since this page loaded. Reload it, then make your changes again.",
};
const INVALID: SaveCardsResult = { ok: false, error: "That is not a valid arrangement." };
const NEEDS_0022: SaveCardsResult = {
  ok: false,
  error: "Migration 0022 has not been run in Supabase yet, so there is nowhere to save this. Run it, then save again.",
};
const NEEDS_0024: SaveCardsResult = {
  ok: false,
  error: "Migration 0024 has not been run in Supabase yet, so the background music has nowhere to be saved. Run it, reload this page, then save again.",
};

interface Row {
  template_id: string;
  rank: number;
  tags: ManualTag[];
  hide_auto_tag: boolean;
  /** Only once 0024 has run: the page sends no music before. */
  bgm_track_id?: string | null;
  updated_at: string;
}

export async function saveCardSettingsAction(input: unknown): Promise<SaveCardsResult> {
  const session = await adminSession();

  if (session === null) {
    console.warn("[admin] saveCardSettingsAction called without a session.");
    return EXPIRED;
  }

  if (typeof input !== "object" || input === null) {
    return INVALID;
  }

  const { groups, cards } = input as { groups?: unknown; cards?: unknown };

  if (!Array.isArray(groups) || !Array.isArray(cards)) {
    return INVALID;
  }

  /* Each design's tags, switch and music, by id: known tags and tracks only, each design once. */
  const chosen = new Map<string, { tags: ManualTag[]; hideAutoTag: boolean; music: string | null }>();
  /* The music comes for every design or for none. */
  const withMusic = cards.some((card) => typeof card === "object" && card !== null && "music" in card);

  for (const card of cards) {
    if (typeof card !== "object" || card === null) {
      return INVALID;
    }

    const { id, tags, hideAutoTag, music } = card as {
      id?: unknown;
      tags?: unknown;
      hideAutoTag?: unknown;
      music?: unknown;
    };

    if (withMusic && !(music === null || isBgmTrackId(music))) {
      return INVALID;
    }

    if (
      typeof id !== "string" ||
      chosen.has(id) ||
      !Array.isArray(tags) ||
      tags.length > MANUAL_TAGS.length ||
      !tags.every(isManualTag) ||
      new Set(tags).size !== tags.length ||
      typeof hideAutoTag !== "boolean"
    ) {
      return INVALID;
    }

    chosen.set(id, {
      tags: MANUAL_TAGS.filter((tag) => tags.includes(tag)),
      hideAutoTag,
      music: withMusic ? (music as string | null) : null,
    });
  }

  /* Every group's order: exactly the listed designs in it, each once. */
  const expected = cardGroups();
  const now = new Date().toISOString();
  const rows: Row[] = [];

  if (groups.length !== expected.length || chosen.size !== expected.reduce((sum, group) => sum + group.templates.length, 0)) {
    return STALE;
  }

  for (const group of expected) {
    const sent = groups.find(
      (entry: unknown) => typeof entry === "object" && entry !== null && (entry as { id?: unknown }).id === group.id,
    ) as { order?: unknown } | undefined;
    const order = sent?.order;
    const ids = group.templates.map((template) => template.id);

    if (
      !Array.isArray(order) ||
      order.length !== ids.length ||
      new Set(order).size !== order.length ||
      !order.every((id) => typeof id === "string" && ids.includes(id))
    ) {
      return STALE;
    }

    for (const [index, id] of (order as string[]).entries()) {
      const card = chosen.get(id);

      if (card === undefined) {
        return STALE;
      }

      rows.push({
        template_id: id,
        rank: index + 1,
        tags: card.tags,
        hide_auto_tag: card.hideAutoTag,
        ...(withMusic ? { bgm_track_id: card.music } : null),
        updated_at: now,
      });
    }
  }

  const { data, error } = await createAdminClient()
    .from("template_settings")
    .upsert(rows, { onConflict: "template_id" })
    .select("*");

  if (error !== null) {
    const pg = postgresError(error);

    if (pg !== null && (pg.code === "PGRST205" || pg.code === "42P01")) {
      return NEEDS_0022;
    }

    /* The table is there and its music column is not. */
    if (withMusic && pg !== null && (pg.code === "PGRST204" || pg.code === "42703")) {
      return NEEDS_0024;
    }

    console.error("[admin] could not save the card settings:", error);
    return { ok: false, error: "Could not save. Please try again." };
  }

  console.info(
    `[admin] ${session.username} saved the card settings: ${rows
      .filter((row) => row.tags.length > 0 || row.hide_auto_tag)
      .map((row) => `${row.template_id} [${[...row.tags, ...(row.hide_auto_tag ? ["no auto tag"] : [])].join(", ")}]`)
      .join("; ") || "no tags"}${
      withMusic ? `; music: ${rows.map((row) => `${row.template_id} ${row.bgm_track_id ?? "none"}`).join(", ")}` : ""
    }`,
  );
  refreshAfterCardsSaved();

  return {
    ok: true,
    cards: adminCardsFrom({ ok: true, data: data ?? [] }, await readTemplateSales(), withMusic),
    savedAt: now,
  };
}
