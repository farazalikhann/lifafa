import { getCoverAnimation } from "@/lib/coverAnimations";
import { DEFAULT_DESIGN } from "@/lib/designDefaults";
import { AI_PRICE_PAISE } from "@/lib/pricing";
import { COVER_MS, FADE_AT_MS } from "@/templates/ai/coverTiming";
import { AI_DESIGNS, aiFrame, type AiDesign } from "@/templates/ai/designs";
import { TAP_TO_OPEN, aiTheme } from "@/templates/ai/shared";
import { SWITCHABLE_SECTIONS } from "@/templates/shared/fromPreset";
import type { TemplateConfig } from "@/templates/types";

/**
 * A design of the AI Collection as a template: one card and one cover for all
 * of them (this folder), in the colours and on the art of its entry in
 * designs.ts. See there for how to add one.
 */
function aiTemplate(design: AiDesign): TemplateConfig {
  const { colours } = design;
  const coverArt = {
    /* The art is the cover's and the first screen's: one file, waited for once. */
    images: [aiFrame(design)],
    timeoutMs: 5000,
    tone: design.tone,
    /* The seal and "Tap to open", and nothing over them. */
    invite: false,
    ink: colours.ink,
    inkMuted: colours.inkSoft,
    /* Skip stands in the corner of the border: on the art's own plain colour, to be read. */
    plaque: `${colours.ground}E6`,
  };

  return {
    id: design.id,
    name: design.name,
    description: design.description,
    /* No tradition's own: its sample is the Hindu wedding, as the Premium Collection's is. */
    category: "hindu",
    categoryLabel: "For every wedding",
    listed: design.listed,
    collection: "ai",
    price: AI_PRICE_PAISE,
    preview: design.preview,
    creditInk: "accent",
    palettes: [{ id: "own", label: design.name, paletteId: design.paletteId, accentOverride: colours.accent }],
    fontPairs: [design.fontPairId],
    sections: SWITCHABLE_SECTIONS,
    baseDesign: {
      ...DEFAULT_DESIGN,
      style: {
        fontPairId: design.fontPairId,
        paletteId: design.paletteId,
        density: "comfortable",
        accentOverride: colours.accent,
        textColors: {
          textPrimary: colours.ink,
          textSecondary: colours.inkSoft,
          cardColor: colours.ground,
          accent: colours.accent,
          chosen: false,
        },
      },
      /* The art is all the decoration there is. */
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
      option: {
        ...getCoverAnimation("envelope-seal"),
        openPromptText: TAP_TO_OPEN,
        durationMs: COVER_MS,
        revealAt: FADE_AT_MS / COVER_MS,
        burstAt: undefined,
        /* Too short for a sound of its own: the music comes in on the tap. */
        sound: null,
        haptic: 10,
        wordsOn: "visual",
        art: () => coverArt,
        film: undefined,
      },
    },
    page: { rsvpTheme: aiTheme(design), keepsakeArt: false },
    print: { background: colours.ground, textPrimary: colours.ink },
    /* The art with the names on a sheet of its own; the countdown is not for paper. */
    printLayout: {
      sheetOf: { cover: 0, family: 1, message: 1, details: 1, timeline: 2, venue: 3, contact: 3, countdown: null },
      customSheet: 4,
    },
  };
}

/** The AI Collection, in the order of designs.ts. */
export const AI_TEMPLATES: readonly TemplateConfig[] = AI_DESIGNS.map(aiTemplate);
