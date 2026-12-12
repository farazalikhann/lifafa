import { unstable_cache } from "next/cache";
import { cardMusicUrl, designTrackOf, needsDesignTrack } from "@/lib/bgm";
import { cardSettingsFrom } from "@/lib/cards/order";
import { CARDS_CACHE_TAG, readSettingsRows } from "@/lib/cards/settings";
import { getTemplate } from "@/templates/registry";
import type { CardConfig } from "@/types/card";

/**
 * What a card plays after the cover's tap, worked out on the server for the
 * pages a guest opens (lib/bgm.ts says the order). SERVER ONLY.
 *
 * A guest's card (/i/) is drawn for every visit, so its design's music is
 * read from a copy kept in Next's data cache under CARDS_CACHE_TAG, like
 * /create's gallery (lib/cards/gallery.ts): emptied and filled again after
 * each save of /admin/cards, and read again at most 10 minutes after it was
 * read. And only when the card needs it: a card made before the library, one
 * on Off, one with its own song or a chosen track that plays, and every card
 * in a build with no track files never ask.
 *
 * The demos are static and read the settings fresh as they are built
 * (demoCardMusic), as they read the pinned reviews: they are built again
 * after each save of /admin/cards.
 *
 * NEVER BREAKS A CARD. A read that fails, or a table or column not there yet,
 * gives each design its starting music (BGM_STARTING_DEFAULTS); a read that
 * hangs is given up after 2 seconds (settings.ts).
 */

/** template_settings as stored; null where it could not be read. */
const cachedSettingsRows = unstable_cache(
  async (): Promise<unknown[] | null> => {
    const rows = await readSettingsRows();
    return rows.ok ? rows.data : null;
  },
  ["cards-settings-rows-v1"],
  { tags: [CARDS_CACHE_TAG], revalidate: 600 },
);

/** A design's music from rows as stored (null: unreadable, so its starting music). */
function designTrackFrom(templateId: string, rows: readonly unknown[] | null): string | null {
  return designTrackOf(templateId, rows === null ? undefined : cardSettingsFrom(rows).get(templateId)?.music);
}

/** The config a guest's card is drawn from, with musicUrl the address it plays (or null for silence). */
function withMusic(config: CardConfig, designTrack: string | null): CardConfig {
  const musicUrl = cardMusicUrl(config, designTrack);
  return musicUrl === (config.musicUrl ?? null) ? config : { ...config, musicUrl };
}

/**
 * A guest's card (/i/) as it is drawn: its config's musicUrl set to what it
 * plays. Reads the design's music only where the card needs it.
 */
export async function cardWithMusic(config: CardConfig): Promise<CardConfig> {
  if (!needsDesignTrack(config)) {
    return withMusic(config, null);
  }

  let rows: unknown[] | null = null;

  try {
    rows = await cachedSettingsRows();
  } catch (cause: unknown) {
    console.error("[bgm] could not read the designs' music; each plays its starting music:", cause);
  }

  return withMusic(config, designTrackFrom(getTemplate(config.templateId).id, rows));
}

/** A demo's card as it is built: read fresh, never from a copy an earlier build kept. */
export async function demoCardMusic(config: CardConfig): Promise<CardConfig> {
  if (!needsDesignTrack(config)) {
    return withMusic(config, null);
  }

  const rows = await readSettingsRows();
  return withMusic(config, designTrackFrom(getTemplate(config.templateId).id, rows.ok ? rows.data : null));
}

/** After a save of /admin/cards: the guests' copy filled again (its tag already emptied). */
export async function fillMusicCache(): Promise<void> {
  await cachedSettingsRows();
}
