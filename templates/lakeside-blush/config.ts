import { getCoverAnimation } from "@/lib/coverAnimations";
import { DEFAULT_DESIGN } from "@/lib/designDefaults";
import { TRADITIONS_PRICE_PAISE } from "@/lib/pricing";
import { JHAROKHA, SCENE, SHUTTER } from "@/templates/lakeside-blush/art";
import { OPEN_MS, RELEASE_MS } from "@/templates/lakeside-blush/coverTiming";
import { blushTheme, INK, INK_SOFT, PAPER, ROSE_DEEP, WINDOW_PROMPT } from "@/templates/lakeside-blush/shared";
import { SWITCHABLE_SECTIONS } from "@/templates/shared/fromPreset";
import type { TemplateConfig } from "@/templates/types";
import type { CoverAnimationOption } from "@/types/coverAnimation";

/** The rose window: the template's own cover, on every card in it. See Cover.tsx, and coverTiming.ts for the times. */
const COVER_ART = {
  /* The scene is the last thing the cover shows and the first thing the card does. */
  images: [JHAROKHA, SHUTTER, SCENE],
  cardPicture: SCENE,
  tone: "light" as const,
  /* The cover letters its own words. */
  invite: false,
  ink: INK,
  inkMuted: INK_SOFT,
};

const COVER_OPTION: CoverAnimationOption = {
  ...getCoverAnimation("envelope-seal"),
  openPromptText: WINDOW_PROMPT,
  durationMs: OPEN_MS,
  revealAt: RELEASE_MS / OPEN_MS,
  burstAt: undefined,
  /* For a card with no song. Where there is one, the song is the opening's sound, from the tap. */
  sound: "curtain",
  songFirst: true,
  haptic: 10,
  wordsOn: "visual",
  art: () => COVER_ART,
  film: undefined,
};

/**
 * Lakeside Blush: for an engagement, in ivory, blush and sage. Made for one
 * couple who asked for a drawn couple on the first page and a fuller, pastel
 * card, and kept as a template so that the editor, the dashboard and the
 * payment treat it as any other.
 *
 * A carved window hung with roses whose shutters open on the couple by a
 * lake. See Card.tsx for the order.
 *
 * NOT LISTED: not in the gallery, not on the home page. Its demo is the
 * sample wedding, as every template's is.
 */
export const LAKESIDE_BLUSH: TemplateConfig = {
  id: "lakeside-blush",
  name: "Lakeside Blush",
  description: "A rose-hung window whose shutters open on the couple beside a pastel lake.",
  category: "hindu",
  listed: false,
  collection: "traditions",
  price: TRADITIONS_PRICE_PAISE,
  preview: null,
  creditInk: "accent",
  palettes: [{ id: "own", label: "Ivory and blush", paletteId: "cream", accentOverride: ROSE_DEEP }],
  fontPairs: ["royal"],
  sections: SWITCHABLE_SECTIONS.filter((id) => id !== "family"),
  baseDesign: {
    ...DEFAULT_DESIGN,
    style: {
      fontPairId: "royal",
      paletteId: "cream",
      density: "comfortable",
      accentOverride: ROSE_DEEP,
      textColors: {
        textPrimary: INK,
        textSecondary: INK_SOFT,
        cardColor: PAPER,
        accent: ROSE_DEEP,
        chosen: false,
      },
    },
    /* Its decoration is its own, the petals included (Petals.tsx): none of the card's shared ones. */
    borderStyle: "none",
    decorMotion: "none",
    butterflies: "none",
    leaves: false,
    petals: "none",
    coverAnimation: "envelope-seal",
    traditionId: "none",
    dateReveal: "simple",
  },
  cover: { option: COVER_OPTION },
  page: {
    rsvpTheme: blushTheme,
    keepsakeArt: false,
    /* The first screen has its own "Scroll" at its foot. */
    scrollCue: false,
  },
  print: { background: PAPER, textPrimary: INK },
  printLayout: {
    sheetOf: {
      cover: 0,
      family: 0,
      message: 0,
      details: 1,
      timeline: 1,
      venue: 2,
      contact: 2,
      countdown: null,
    },
    customSheet: 3,
  },
};
