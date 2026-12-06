import { getFontPair, namesFaceOf } from "@/lib/fontPairs";
import type { CardLanguage } from "@/types/card";
import type { FontPairId } from "@/types/style";

/**
 * The faces a card's first screen sets, so a page can ask for them early
 * (components/invite/CardFontsEarly.tsx).
 *
 * WHY. The cover waits behind its loader until the fonts are in
 * (lib/cardReady.ts), and a browser fetches a face only once some text set
 * in it has been laid out. The card is drawn after its script has run, so on
 * a slow phone its faces were only asked for some three seconds in, and the
 * loader waited on them.
 *
 * WHAT. The card's own pair, each role at the weight it is set in, as the
 * templates and CardCanvas set them: the names (the pair's names face, or its
 * heading), the headings and the text. The page's own text is Inter
 * (--font-sans), which the cover's hint and the bars around the card are set
 * in. A card opening in Hindi also sets the pair's Devanagari heading and text
 * faces.
 *
 * A face named here is one the card would fetch anyway: asking for it early
 * changes when, never whether. Anything else the card sets (an Arabic or
 * Gurmukhi line, a bold word in a static face) is fetched as before.
 */

/** Which unicode range of a face is wanted: a sample of it picks the file. */
export type FontScript = "latin" | "devanagari";

export interface CardFontLoad {
  /** The --font-* variable on :root that names the family (app/fonts/fonts.css). */
  variable: string;
  weight: number;
  script: FontScript;
}

/** Text in each range, for document.fonts.load to match the face's unicode-range against. */
export const FONT_SCRIPT_SAMPLE: Readonly<Record<FontScript, string>> = {
  latin: "Aa",
  devanagari: "क",
};

/** Text set in the face of a card's pair with no other weight given. */
const BODY_WEIGHT = 400;

/** The page's own face around the card. */
const PAGE_FACE: CardFontLoad = { variable: "--font-sans", weight: BODY_WEIGHT, script: "latin" };

export function cardFontLoads(fontPairId: FontPairId, language: CardLanguage): CardFontLoad[] {
  const pair = getFontPair(fontPairId);
  /* The weight the names are set in; the face is the pair's own (namesFaceOf names the stack of both scripts). */
  const names = { variable: pair.names?.variable ?? pair.headingVar, weight: namesFaceOf(pair).weight };
  const loads: CardFontLoad[] = [
    { variable: names.variable, weight: names.weight, script: "latin" },
    { variable: pair.headingVar, weight: pair.headingWeight, script: "latin" },
    { variable: pair.bodyVar, weight: BODY_WEIGHT, script: "latin" },
    PAGE_FACE,
  ];

  /*
    Not the pair's Devanagari names face: whether a card sets anything in it
    depends on its words (names written in Hindi, a template's own Hindi line),
    and a Mulmul card in Hindi with its names in English never fetches it.
  */
  if (language === "hi") {
    loads.push(
      { variable: pair.headingHi, weight: pair.headingWeight, script: "devanagari" },
      { variable: pair.bodyHi, weight: BODY_WEIGHT, script: "devanagari" },
    );
  }

  const seen = new Set<string>();

  return loads.filter((load) => {
    const key = `${load.variable} ${load.weight} ${load.script}`;

    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

/**
 * The inline script that asks for them: run by the HTML parser where it
 * stands, which is after the stylesheet that declares the faces (a script
 * waits for the stylesheets above it). Each variable is read off :root and
 * its first family handed to document.fonts.load with a sample of the
 * range, so the browser's own matching picks the file, exactly the one the
 * card's text will use: no URL here to fall out of step with fonts.css, and
 * nothing fetched twice. A browser without the Font Loading API, or any
 * failure, leaves the fonts to be found as before.
 */
export function cardFontsScript(loads: readonly CardFontLoad[]): string {
  const list = JSON.stringify(
    loads.map((load) => [load.variable, load.weight, FONT_SCRIPT_SAMPLE[load.script]]),
  );

  return `(function(){try{var f=document.fonts;if(!f||!f.load)return;var s=getComputedStyle(document.documentElement);${list}.forEach(function(x){var n=s.getPropertyValue(x[0]).split(",")[0].trim();if(n)f.load(x[1]+" 16px "+n,x[2]).catch(function(){})})}catch(e){}})()`;
}
