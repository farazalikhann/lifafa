/**
 * The background music library: the soft tracks a card can play after the
 * guest's tap on the cover, and which one a card plays.
 *
 * WHAT A CARD PLAYS, in this order (cardMusicUrl):
 *
 *   1. the host's own song, card_config.musicUrl, as it always has;
 *   2. the library track the host chose in step 3 (card_config.bgm);
 *   3. its design's music, which the admin sets per design in /admin/cards
 *      (template_settings.bgm_track_id, 0024; before 0024, BGM_STARTING_DEFAULTS);
 *   4. nothing.
 *
 * "off" in card_config.bgm always wins, over the host's own song too. A card
 * made before this existed has no bgm at all and keeps exactly what it had:
 * its own song, or silence. New cards start on "design".
 *
 * A TRACK PLAYS ONLY IF ITS FILE WAS THERE WHEN THE SITE WAS BUILT.
 * next.config.ts lists public/music/bgm/*.m4a into LIFAFA_BGM_FILES, inlined
 * into the server and browser bundles alike. A track without its file is never
 * played, offered to a host or asked for: the card is silent, with no request
 * and no error. scripts/prepare-bgm.mjs makes the files.
 *
 * Plain module, no server imports: the wizard, the admin and the server pages
 * all read it.
 */

export interface BgmTrack {
  /** Its file's name and what card_config.bgm and template_settings store. Never renamed once shipped. */
  id: string;
  /** What hosts and the admin see. English. */
  title: string;
  mood: string;
  /** Under /public. */
  file: string;
  /** Where a card starts playing it, in seconds. Loops start from the file's beginning. */
  startSeconds: number;
  /** Where the recording and its licence came from. Written by scripts/prepare-bgm.mjs. */
  source: string | null;
}

/*
  One field to a line, as scripts/prepare-bgm.mjs rewrites `source` here.

  Every track with a source is from Pixabay, under the Pixabay Content
  License (free for commercial use, no attribution required), downloaded on
  15 Dec 2026; its loop is a stretch of the recording (prepare-bgm's --from
  and --length), not the whole of it.
*/
export const BGM_TRACKS = [
  {
    id: "royal-shehnai",
    title: "Royal Shehnai",
    mood: "Regal and festive",
    file: "/music/bgm/royal-shehnai.m4a",
    startSeconds: 0,
    source: null,
  },
  {
    id: "soft-sitar",
    title: "Soft Sitar",
    mood: "Gentle and warm",
    file: "/music/bgm/soft-sitar.m4a",
    startSeconds: 0,
    source: "Pixabay, alex-morgan, \"Sitar Indian Instrumental Music\", track 583288",
  },
  {
    id: "santoor-morning",
    title: "Santoor Morning",
    mood: "Bright and calm",
    file: "/music/bgm/santoor-morning.m4a",
    startSeconds: 0,
    source: "Pixabay, turning_pages, \"Santoor Sunrise\", track 627837",
  },
  {
    id: "flute-calm",
    title: "Calm Flute",
    mood: "Peaceful",
    file: "/music/bgm/flute-calm.m4a",
    startSeconds: 0,
    source: "Pixabay, boopul, \"Indian Bansuri Flute Tarana Raga Music\", track 525950",
  },
  {
    id: "piano-romance",
    title: "Piano Romance",
    mood: "Romantic",
    file: "/music/bgm/piano-romance.m4a",
    startSeconds: 0,
    source: "Pixabay, atlasaudio, \"Wedding Romantic\", track 648371",
  },
  {
    id: "nikah-instrumental",
    title: "Nikah Instrumental",
    mood: "Graceful and serene",
    file: "/music/bgm/nikah-instrumental.m4a",
    startSeconds: 0,
    source: "Pixabay, mohamed_hassan, \"Mystic Romance\", track 391697",
  },
  {
    id: "dhol-light",
    title: "Light Dhol",
    mood: "Joyful and lively",
    file: "/music/bgm/dhol-light.m4a",
    startSeconds: 0,
    source: null,
  },
  {
    id: "festive-shubh",
    title: "Festive Shubh",
    mood: "Celebratory",
    file: "/music/bgm/festive-shubh.m4a",
    startSeconds: 0,
    source: "Pixabay, nastelbom, \"Indian\", track 434482",
  },
] as const satisfies readonly BgmTrack[];

export type BgmTrackId = (typeof BGM_TRACKS)[number]["id"];

/**
 * Each design's music until the admin sets it in /admin/cards: what 0024
 * seeds into template_settings, and what a design plays while 0024 has not
 * run, has no row, or cannot be read. A design not named here has none.
 */
export const BGM_STARTING_DEFAULTS: Readonly<Record<string, BgmTrackId>> = {
  "emerald-shahi": "royal-shehnai",
  "shahi-darwaza": "royal-shehnai",
  mulmul: "soft-sitar",
  /* Not in 0024's seed, which came before it: with no row it plays this, until a row is stored for it. */
  "chandni-mahal": "royal-shehnai",
  /* Nor is this one, made for one wedding that brings its own song: this plays until that is in. */
  "monisha-ivory": "festive-shubh",
  /* And this one, made for one engagement. */
  "ivory-ring": "piano-romance",
  "lakeside-blush": "piano-romance",
  "gulab-mahal": "soft-sitar",
  "dak-ghar": "santoor-morning",
  "nikah-blush": "nikah-instrumental",
  "kesri-anand-karaj": "dhol-light",
  "shubh-vivah-ivory": "festive-shubh",
  "maroon-royal": "festive-shubh",
  "ivory-chapel": "piano-romance",
  classic: "piano-romance",
  "bodhi-ivory": "flute-calm",
  "lotus-blush": "flute-calm",
  /* The AI Collection (templates/ai/designs.ts), later than 0024's seed too. */
  "royal-mandap": "festive-shubh",
  "phulkari-bloom": "santoor-morning",
  "banarasi-silk": "soft-sitar",
};

/**
 * card_config.bgm: "design" (the design's music, a new card's default),
 * "off", or a track's id. Absent on every card made before there was a
 * library.
 */
export type BgmChoice = "design" | "off" | BgmTrackId;

/** The ids whose files were in public/music/bgm at build time (next.config.ts). */
const FILES: ReadonlySet<string> = new Set(
  (process.env.LIFAFA_BGM_FILES ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter((id) => id.length > 0),
);

export function isBgmTrackId(value: unknown): value is BgmTrackId {
  return typeof value === "string" && BGM_TRACKS.some((track) => track.id === value);
}

/** The library's track with this id, file or no file; null for anything else. */
export function bgmTrack(id: unknown): BgmTrack | null {
  return BGM_TRACKS.find((track) => track.id === id) ?? null;
}

/** Whether this track's file was there at build time, so it can be played. */
export function bgmAvailable(id: unknown): boolean {
  return isBgmTrackId(id) && FILES.has(id);
}

/** The track if it can be played; null for no file or no such track. */
export function playableTrack(id: unknown): BgmTrack | null {
  return bgmAvailable(id) ? bgmTrack(id) : null;
}

/** Every track that can be played, in the library's order. */
export function availableBgmTracks(): BgmTrack[] {
  return BGM_TRACKS.filter((track) => FILES.has(track.id));
}

/** Its address, starting at its start offset (a media fragment, which every phone browser honours). */
export function bgmUrl(track: BgmTrack): string {
  return track.startSeconds > 0 ? `${track.file}#t=${track.startSeconds}` : track.file;
}

/**
 * A design's music: what the admin stored for it, or its starting default
 * where nothing is stored (`stored` undefined: no row, 0024 not run, or the
 * settings unreadable). Stored null, or an id this build does not know, is no
 * music. File or no file: see playableTrack.
 */
export function designTrackOf(templateId: string, stored: string | null | undefined): BgmTrackId | null {
  if (stored === undefined) {
    return BGM_STARTING_DEFAULTS[templateId] ?? null;
  }

  return isBgmTrackId(stored) ? stored : null;
}

/** What a card's config says about music: its own song, and its choice. */
interface CardMusicFields {
  musicUrl?: string | null;
  bgm?: string;
}

/**
 * The address a card plays after the cover's tap, or null for silence.
 * `designTrackId` is its design's music (designTrackOf).
 */
export function cardMusicUrl(config: CardMusicFields, designTrackId: string | null): string | null {
  const own = config.musicUrl ?? null;

  if (config.bgm === "off") {
    return null;
  }

  if (own !== null || config.bgm === undefined) {
    /* The host's own song; on a card made before the library, that or silence, as before. */
    return own;
  }

  const chosen = config.bgm === "design" ? null : playableTrack(config.bgm);
  const track = chosen ?? playableTrack(designTrackId);

  return track === null ? null : bgmUrl(track);
}

/**
 * Whether what a card plays depends on its design's music, so the page must
 * know it. False where nothing could play anyway (no files in this build), and
 * for every card whose own song, chosen track, Off or age already decides.
 */
export function needsDesignTrack(config: CardMusicFields): boolean {
  if (FILES.size === 0 || config.bgm === undefined || config.bgm === "off" || (config.musicUrl ?? null) !== null) {
    return false;
  }

  return config.bgm === "design" || playableTrack(config.bgm) === null;
}
