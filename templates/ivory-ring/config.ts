import { getCoverAnimation } from "@/lib/coverAnimations";
import { DEFAULT_DESIGN } from "@/lib/designDefaults";
import { TRADITIONS_PRICE_PAISE } from "@/lib/pricing";
import { COVER_LID, COVER_SCENE, RING } from "@/templates/ivory-ring/art";
import { OPEN_MS, RELEASE_MS } from "@/templates/ivory-ring/coverTiming";
import { BOX_PROMPT, GOLD_DEEP, INK, INK_SOFT, PAPER, ringTheme } from "@/templates/ivory-ring/shared";
import { SWITCHABLE_SECTIONS } from "@/templates/shared/fromPreset";
import type { TemplateConfig } from "@/templates/types";
import type { CoverAnimationOption } from "@/types/coverAnimation";

/** The ring box: the template's own cover, on every card in it. See Cover.tsx, and coverTiming.ts for the times. */
const COVER_ART = {
  /* The ring is the last thing the cover shows and the first thing the card does. */
  images: [COVER_SCENE, COVER_LID, RING],
  tone: "light" as const,
  /* The cover letters its own words. */
  invite: false,
  ink: INK,
  inkMuted: INK_SOFT,
};

const COVER_OPTION: CoverAnimationOption = {
  ...getCoverAnimation("envelope-seal"),
  openPromptText: BOX_PROMPT,
  durationMs: OPEN_MS,
  revealAt: RELEASE_MS / OPEN_MS,
  burstAt: undefined,
  sound: "curtain",
  haptic: 10,
  wordsOn: "visual",
  art: () => COVER_ART,
  film: undefined,
};

/**
 * Ivory Ring: for an engagement. Made for one couple who wanted ivory and
 * gold and no bride and groom on the card, and kept as a template so that the
 * editor, the dashboard and the payment treat it as any other.
 *
 * A velvet ring box on silk that opens at a tap; the ring rises out of it and
 * becomes the frame the names are in. See Card.tsx for the order.
 *
 * NOT LISTED: not in the gallery, not on the home page. Its demo is the
 * sample wedding, as every template's is.
 */
export const IVORY_RING: TemplateConfig = {
  id: "ivory-ring",
  name: "Ivory Ring",
  description: "A velvet ring box on ivory silk, opening onto a gold ring hung with jasmine and roses.",
  category: "hindu",
  listed: false,
  collection: "traditions",
  price: TRADITIONS_PRICE_PAISE,
  preview: null,
  creditInk: "accent",
  palettes: [{ id: "own", label: "Ivory and gold", paletteId: "cream", accentOverride: GOLD_DEEP }],
  fontPairs: ["royal"],
  sections: SWITCHABLE_SECTIONS.filter((id) => id !== "family"),
  baseDesign: {
    ...DEFAULT_DESIGN,
    style: {
      fontPairId: "royal",
      paletteId: "cream",
      density: "comfortable",
      accentOverride: GOLD_DEEP,
      textColors: {
        textPrimary: INK,
        textSecondary: INK_SOFT,
        cardColor: PAPER,
        accent: GOLD_DEEP,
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
    rsvpTheme: ringTheme,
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
