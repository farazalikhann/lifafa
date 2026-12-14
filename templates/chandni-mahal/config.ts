import { getCoverAnimation } from "@/lib/coverAnimations";
import { DEFAULT_DESIGN } from "@/lib/designDefaults";
import { ART, COVER_IMAGES } from "@/templates/chandni-mahal/art";
import { FALLBACK_TIMING, FILM_TIMING } from "@/templates/chandni-mahal/coverTiming";
import {
  GATES_PROMPT,
  GOLD,
  IVORY,
  IVORY_SOFT,
  LOADING_TEXT,
  MIDNIGHT,
  PLUM,
  replyTheme,
} from "@/templates/chandni-mahal/shared";
import { SWITCHABLE_SECTIONS } from "@/templates/shared/fromPreset";
import { CHANDNI_MAHAL_LISTING } from "@/templates/premium";
import type { TemplateConfig } from "@/templates/types";
import type { CoverAnimationOption } from "@/types/coverAnimation";

/**
 * The gates: the template's own cover, on every card in it.
 *
 * A palace gateway at night, its carved doors shut, lanterns lit either side
 * and candles down the steps. A touch anywhere opens it: a film of the gates
 * swinging open plays over it and ends on the open gates with the lit floral
 * arch inside, which is the card's first screen. See Cover.tsx for the parts
 * and coverTiming.ts for the times.
 *
 *   The loader is the night with one small brass lantern swaying on it,
 *   "Your invitation is on its way". It waits for the fonts, the closed gates
 *   and the open ones, and no longer than five seconds. The film is fetched
 *   once the cover is up.
 *
 *   Its own sound, Sheesh Mahal's chimes and doors, goes as the gates start
 *   to move.
 *
 *   The shell's "You are invited" is left off the closed cover: the doorway
 *   says "Together with their families" with the names, as the film ends.
 */
const ENVELOPE = getCoverAnimation("envelope-seal");
const COVER_ART = {
  images: COVER_IMAGES,
  timeoutMs: 5000,
  tone: "dark" as const,
  invite: false,
  /* Skip, over the night: ivory on a little midnight. */
  ink: IVORY,
  inkMuted: IVORY_SOFT,
  plaque: "rgb(20 17 48 / 0.78)",
  plaqueEdge: GOLD,
  loader: {
    kind: "picture" as const,
    src: ART.lantern,
    text: LOADING_TEXT,
    ground: MIDNIGHT,
    ink: IVORY_SOFT,
    motion: "sway" as const,
  },
};

const COVER_OPTION: CoverAnimationOption = {
  ...ENVELOPE,
  openPromptText: GATES_PROMPT,
  /* What opens when the film cannot: the two leaves swung open on their hinges over the open gates. */
  durationMs: FALLBACK_TIMING.durationMs,
  revealAt: FALLBACK_TIMING.revealAt,
  burstAt: undefined,
  sound: "chandni-mahal",
  /* The cover's own 10ms tick, on the first touch (Cover.tsx); the shell's would make it two. */
  haptic: undefined,
  wordsOn: "visual",
  art: () => COVER_ART,
  film: () => FILM_TIMING,
};

/**
 * Chandni Mahal: an original night-palace wedding card, lit by lanterns,
 * candles and fireworks.
 *
 * The palace gates swing open onto a lit floral arch, the couple's names in
 * the bright doorway and the night sky bursting over the dome. Below it
 * everything is on midnight velvet flecked with gold: the date carried up on
 * a paper sky lantern, the hosts' note in a carved jharokha, the venue over a
 * lake palace, the functions in a corridor of glowing arches, the dress code
 * in a gold-edged panel, the reply on a card over candle-lit steps, and the
 * last words under the fireworks. See Card.tsx.
 *
 * A CARD FOR EVERY WEDDING: no symbol of any faith on it, and no floating
 * diyas. Its sample is the Hindu wedding.
 *
 * NOT IN THE GALLERY YET (listed: false in templates/premium.ts): /create
 * sends a link to it back to the gallery, and its demo's buttons open the
 * gallery, until it is reviewed. It is in the Premium Collection at the
 * Premium price, and seen at /demo/chandni-mahal.
 */
export const CHANDNI_MAHAL: TemplateConfig = {
  creditInk: "accent",
  ...CHANDNI_MAHAL_LISTING,
  description: "Palace gates swing open at night onto a lit floral arch, under lanterns and fireworks.",
  /* Only for which sample wedding its demo shows: the Premium Collection has no chips. */
  category: "hindu",
  categoryLabel: "For every wedding",
  palettes: [{ id: "own", label: "Midnight and gold", paletteId: "midnight", accentOverride: GOLD }],
  fontPairs: ["royal", "graceful", "romantic"],
  sections: SWITCHABLE_SECTIONS,
  baseDesign: {
    ...DEFAULT_DESIGN,
    style: {
      fontPairId: "royal",
      /* The nearest of the card's palettes, for anything that reads one by name. */
      paletteId: "midnight",
      density: "comfortable",
      accentOverride: GOLD,
      /* The night and its inks: what the card below the hero, and the page round it, are painted in. */
      textColors: {
        textPrimary: IVORY,
        textSecondary: IVORY_SOFT,
        cardColor: MIDNIGHT,
        accent: GOLD,
        chosen: false,
      },
    },
    /* Its decoration is its own (the lanterns, the roses, its few sparkles): none of the card's shared ones. */
    borderStyle: "none",
    decorMotion: "none",
    butterflies: "none",
    leaves: false,
    petals: "none",
    coverAnimation: "envelope-seal",
    traditionId: "none",
    dateReveal: "simple",
  },
  cover: {
    option: COVER_OPTION,
  },
  page: {
    rsvpTheme: replyTheme,
    keepsakeArt: false,
  },
  /* The printed copy on ivory paper in plum ink: the night would print as a sheet of black. */
  print: { background: IVORY, textPrimary: PLUM },
};
