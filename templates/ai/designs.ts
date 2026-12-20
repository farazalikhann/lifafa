import type { StaticImageData } from "next/image";
import banarasiSilkPreview from "@/templates/ai/previews/banarasi-silk.webp";
import phulkariBloomPreview from "@/templates/ai/previews/phulkari-bloom.webp";
import royalMandapPreview from "@/templates/ai/previews/royal-mandap.webp";
import type { FontPairId, PaletteId } from "@/types/style";

/**
 * The AI Collection's designs: everything that tells one from another.
 *
 * A NEW DESIGN IS ITS ART AND ONE ENTRY HERE. The card, its cover, the reply
 * panel and the closing are the same for all of them (Card.tsx and the rest
 * of this folder) and read the entry of the design they are drawing:
 *
 *   1. The art: a 9:16 frame with a plain middle, made into
 *      public/ai/<id>/frame.webp by scripts/prepare-ai-art.mjs.
 *   2. An entry in AI_DESIGNS below: where the plain middle is, and the
 *      colours, read off the art.
 *   3. Its music, in BGM_STARTING_DEFAULTS (lib/bgm.ts); and, for a font pair no
 *      design here has used, its letters in letterWidths.ts.
 *   4. Its gallery picture: node scripts/shoot-templates.mjs <id>, then
 *      imported here.
 *
 * No image but the frame: the sections under the first screen are the art's
 * own centre colour with bands in its border's colours, drawn in CSS.
 */
export interface AiDesign {
  /** Written into every card saved with it. Never renamed. Also its folder in public/ai/. */
  id: string;
  name: string;
  /** One short line, under the name in its demo's description. */
  description: string;
  /** Whether /create offers it. */
  listed: boolean;
  /** The first screen of its sample card, for the gallery. Null until it has been shot. */
  preview: StaticImageData | null;
  /** Whether the art is dark or light, for what the shell draws over the cover. */
  tone: "dark" | "light";
  /**
   * The plain middle of the art, as its distance from each edge in percent of
   * the picture. The names, the date and the seal are kept inside it.
   */
  clear: { top: number; right: number; bottom: number; left: number };
  fontPairId: FontPairId;
  /** The nearest of the card palettes (lib/palettes.ts), for what the colours below do not name. */
  paletteId: PaletteId;
  colours: {
    /** The art's centre colour: the page, and every other section. */
    ground: string;
    /** A shade off it: the sections between, and the cards on them. */
    panel: string;
    /** The names, the headings and the figures. */
    ink: string;
    /** Everything else that is read. */
    inkSoft: string;
    /** Small capitals, the joining word and the filled button. Read on both grounds. */
    accent: string;
    /** On the filled button. */
    onAccent: string;
    /** Hairlines. */
    line: string;
    /** The row of points on a band's edge, one after the other. */
    edge: readonly [string, string];
    /** The seal, from its lit side to its dark one, and what is pressed into it. */
    seal: readonly [string, string, string];
    sealInk: string;
  };
}

export const ROYAL_MANDAP: AiDesign = {
  id: "royal-mandap",
  name: "Royal Mandap",
  description: "A gold mandap hung with jasmine and bells, on deep maroon.",
  listed: true,
  preview: royalMandapPreview,
  tone: "dark",
  /* The panel under the arch, inside its corner flourishes. */
  clear: { top: 42.5, right: 20, bottom: 13.5, left: 20 },
  fontPairId: "royal",
  paletteId: "maroon",
  colours: {
    ground: "#52091A",
    panel: "#420613",
    ink: "#FBEFDC",
    inkSoft: "#E9D3BC",
    accent: "#E3BC7E",
    onAccent: "#3B0510",
    line: "#A8743F",
    edge: ["#D2A262", "#F3E6CF"],
    seal: ["#F0D49B", "#C8954F", "#8A5A2B"],
    sealInk: "#4A0817",
  },
};

export const PHULKARI_BLOOM: AiDesign = {
  id: "phulkari-bloom",
  name: "Phulkari Bloom",
  description: "Cream linen between two bands of bright phulkari embroidery.",
  listed: true,
  preview: phulkariBloomPreview,
  tone: "light",
  clear: { top: 25, right: 9, bottom: 24.5, left: 9 },
  fontPairId: "romantic",
  paletteId: "cream",
  colours: {
    ground: "#E5DFCE",
    panel: "#F3EFE3",
    ink: "#7E1030",
    inkSoft: "#4E2E28",
    accent: "#A3162F",
    onAccent: "#FFF8EC",
    line: "#C98A5E",
    edge: ["#CF6022", "#C4315A"],
    seal: ["#DE5C7E", "#B01D45", "#7C0F2E"],
    sealInk: "#FFF1E0",
  },
};

export const BANARASI_SILK: AiDesign = {
  id: "banarasi-silk",
  name: "Banarasi Silk",
  description: "Wine silk with a gold zari border and small woven butis.",
  listed: true,
  preview: banarasiSilkPreview,
  tone: "dark",
  /* Inside the butis, which stand a little way in from the border. */
  clear: { top: 17, right: 20.5, bottom: 17, left: 20.5 },
  fontPairId: "graceful",
  paletteId: "maroon",
  colours: {
    ground: "#611829",
    panel: "#4D101F",
    ink: "#FBEEDB",
    inkSoft: "#EBD5C2",
    accent: "#E6C08A",
    onAccent: "#430C1A",
    line: "#AC8058",
    edge: ["#D0A472", "#D0A472"],
    seal: ["#EBCB95", "#BF8F55", "#80552F"],
    sealInk: "#4D101F",
  },
};

export const AI_DESIGNS: readonly AiDesign[] = [ROYAL_MANDAP, PHULKARI_BLOOM, BANARASI_SILK];

/** The design a card is on. `unknown`, as getTemplate's: it is read out of stored JSON. */
export function aiDesign(templateId: unknown): AiDesign {
  return AI_DESIGNS.find((design) => design.id === templateId) ?? ROYAL_MANDAP;
}

/** Its one picture. */
export function aiFrame(design: AiDesign): string {
  return `/ai/${design.id}/frame.webp`;
}
