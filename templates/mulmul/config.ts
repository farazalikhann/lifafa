import { getCoverAnimation } from "@/lib/coverAnimations";
import { DEFAULT_DESIGN } from "@/lib/designDefaults";
import { ART, COVER_IMAGES } from "@/templates/mulmul/art";
import { FALLBACK_TIMING, FILM_TIMING } from "@/templates/mulmul/coverTiming";
import {
  BLUSH,
  GOLD,
  INK,
  INK_SOFT,
  IVORY,
  LOADING_TEXT,
  PEACH_DEEP,
  VEIL_PROMPT,
  replyTheme,
} from "@/templates/mulmul/shared";
import { SWITCHABLE_SECTIONS } from "@/templates/shared/fromPreset";
import { MULMUL_LISTING } from "@/templates/premium";
import type { TemplateConfig } from "@/templates/types";
import type { CoverAnimationOption } from "@/types/coverAnimation";

/**
 * The veil: the template's own cover, on every card in it.
 *
 * A sheer blush dupatta with a chikankari border, pinned with a pearl and
 * kundan brooch, lies over the invitation. A touch anywhere lifts it: a film
 * of the veil drawn away plays over it and ends on the ivory arch, which is
 * the card's first screen. See Cover.tsx for the parts and coverTiming.ts for
 * the times.
 *
 *   The loader is the card's blush with one embroidered petal pulsing on it,
 *   "Your invitation is on its way". It waits for the fonts, the veil and
 *   the arch, and no longer than five seconds. The film is fetched once the
 *   cover is up.
 *
 *   Its own sound, a soft swish of cloth, goes as the veil starts to move.
 *
 *   The shell's "You are invited" is left off the closed cover: the arch
 *   says "Together with their families" with the names, as the film ends.
 */
const ENVELOPE = getCoverAnimation("envelope-seal");
const COVER_ART = {
  images: COVER_IMAGES,
  timeoutMs: 5000,
  tone: "light" as const,
  invite: false,
  /* Skip, over the veil: rose brown on a little ivory. */
  ink: INK,
  inkMuted: INK_SOFT,
  plaque: "rgb(251 246 239 / 0.82)",
  plaqueEdge: GOLD,
  loader: {
    kind: "picture" as const,
    src: ART.petal,
    text: LOADING_TEXT,
    ground: BLUSH,
    ink: INK,
  },
};

const COVER_OPTION: CoverAnimationOption = {
  ...ENVELOPE,
  openPromptText: VEIL_PROMPT,
  /* What opens when the film cannot: the veil sliding away over the arch. */
  durationMs: FALLBACK_TIMING.durationMs,
  revealAt: FALLBACK_TIMING.revealAt,
  burstAt: undefined,
  sound: "mulmul",
  /* The cover's own 10ms tick, on the first touch (Cover.tsx); the shell's would make it two. */
  haptic: undefined,
  wordsOn: "visual",
  art: () => COVER_ART,
  film: () => FILM_TIMING,
};

/**
 * Mulmul: an original Lucknowi chikankari card in blush peach and ivory.
 *
 * A veil lifts off an ivory arch with the couple's initials in its medallion
 * and their names inside. Below it everything is embroidered cloth on ivory
 * mulmul: the date on a banner that unrolls from its brass rod, the hosts'
 * note on a rumaal that unfolds, the venue in a book whose paper haveli rises
 * off the page (on blush), the functions on a hand fan that opens, the dress
 * code in a box, the reply form on a card drawn out of a potli (on blush),
 * and the couple's monogram in a wreath to close. See Card.tsx.
 *
 * A CARD FOR EVERY WEDDING: no symbol of any faith on it. Its sample is the
 * Hindu wedding.
 *
 * IN THE PREMIUM COLLECTION, SECOND after Emerald Shahi, at the Premium
 * price, with a "New" badge; its gallery preview is the arch with the
 * sample's names, and the landing page's carousel plays its recorded opening.
 */
export const MULMUL: TemplateConfig = {
  creditInk: "accent",
  ...MULMUL_LISTING,
  description:
    "A blush chikankari veil lifts off an ivory arch embroidered in peach and white.",
  /* Only for which sample wedding its demo shows: the Premium Collection has no chips. */
  category: "hindu",
  categoryLabel: "For every wedding",
  badge: "New",
  palettes: [
    { id: "own", label: "Blush and ivory", paletteId: "blush", accentOverride: PEACH_DEEP },
  ],
  fontPairs: ["royal", "graceful", "romantic"],
  sections: SWITCHABLE_SECTIONS,
  baseDesign: {
    ...DEFAULT_DESIGN,
    style: {
      fontPairId: "royal",
      /* The nearest of the card's palettes, for anything that reads one by name. */
      paletteId: "blush",
      density: "comfortable",
      accentOverride: PEACH_DEEP,
      /* The ivory mulmul and its inks: what the card below the hero, and the page round it, are painted in. */
      textColors: {
        textPrimary: INK,
        textSecondary: INK_SOFT,
        cardColor: IVORY,
        accent: PEACH_DEEP,
        chosen: false,
      },
    },
    /* Its decoration is its own embroidery, its drifting petals included (Petals.tsx): none of the card's shared ones. */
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
  print: { background: IVORY, textPrimary: INK },
};
