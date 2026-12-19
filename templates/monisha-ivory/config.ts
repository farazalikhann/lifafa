import { getCoverAnimation } from "@/lib/coverAnimations";
import { DEFAULT_DESIGN } from "@/lib/designDefaults";
import { TRADITIONS_PRICE_PAISE } from "@/lib/pricing";
import { UNTIE_FADE_AT_MS, UNTIE_MS } from "@/templates/monisha-ivory/coverTiming";
import {
  CREAM,
  CRIMSON,
  INK,
  INK_SOFT,
  SEAL_PROMPT,
  ivoryTheme,
} from "@/templates/monisha-ivory/shared";
import { SWITCHABLE_SECTIONS } from "@/templates/shared/fromPreset";
import type { TemplateConfig } from "@/templates/types";
import type { CoverAnimationOption } from "@/types/coverAnimation";

/**
 * The wax seal and the ribbon: the template's own cover, on every card in it.
 * The first tap breaks the seal, the second unties the ribbon and opens the
 * card; see Cover.tsx, and coverTiming.ts for the times.
 *
 * Drawn in code, so it waits for the fonts alone. The soft swish of cloth the
 * curtain cover has goes with the ribbon.
 */
const COVER_ART = {
  images: [],
  tone: "light" as const,
  /* The seal says "You're invited" itself, with the names and the dates. */
  invite: false,
  ink: INK,
  inkMuted: INK_SOFT,
};

const COVER_OPTION: CoverAnimationOption = {
  ...getCoverAnimation("envelope-seal"),
  openPromptText: SEAL_PROMPT,
  durationMs: UNTIE_MS,
  revealAt: UNTIE_FADE_AT_MS / UNTIE_MS,
  burstAt: undefined,
  sound: "curtain",
  haptic: 10,
  wordsOn: "visual",
  art: () => COVER_ART,
  film: undefined,
};

/**
 * Monisha Ivory: made for one wedding, from a design the bride drew up
 * herself, and kept as a template so the editor, the dashboard and the
 * payment treat that card as any other.
 *
 * An ivory arch edged in crimson and gold with lotuses, the names in crimson
 * script, rose petals; a red wax seal with the couple's initials, then a pink
 * ribbon to untie. See Card.tsx for the order and what each part reads.
 *
 * NOT LISTED: not in the gallery, not on the home page. Its demo is the
 * sample wedding, as every template's is.
 */
export const MONISHA_IVORY: TemplateConfig = {
  id: "monisha-ivory",
  name: "Monisha Ivory",
  description: "A wax seal and a pink ribbon, opening onto an ivory arch with lotuses and rose petals.",
  category: "hindu",
  listed: false,
  collection: "traditions",
  price: TRADITIONS_PRICE_PAISE,
  preview: null,
  creditInk: "accent",
  palettes: [{ id: "own", label: "Ivory and crimson", paletteId: "cream", accentOverride: CRIMSON }],
  fontPairs: ["royal"],
  sections: SWITCHABLE_SECTIONS,
  baseDesign: {
    ...DEFAULT_DESIGN,
    style: {
      fontPairId: "royal",
      paletteId: "cream",
      density: "comfortable",
      accentOverride: CRIMSON,
      textColors: {
        textPrimary: INK,
        textSecondary: INK_SOFT,
        cardColor: CREAM,
        accent: CRIMSON,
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
    rsvpTheme: ivoryTheme,
    keepsakeArt: false,
    /* The arch has its own "Scroll" under it. */
    scrollCue: false,
  },
  print: { background: CREAM, textPrimary: INK },
  /* The families and the note are on the arch with the names, so they share its sheet; then this card's own order. */
  printLayout: {
    sheetOf: {
      cover: 0,
      family: 0,
      message: 0,
      details: 1,
      timeline: 2,
      venue: 3,
      contact: 3,
      countdown: null,
    },
    customSheet: 4,
  },
};
