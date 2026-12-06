import type { ReactElement } from "react";
import { cardFontLoads, cardFontsScript } from "@/lib/cardFonts";
import type { CardLanguage } from "@/types/card";
import type { FontPairId } from "@/types/style";

/**
 * Asks for a card's fonts as soon as the page's stylesheet is in, rather than
 * once the card has been drawn (lib/cardFonts.ts says which and why). Goes
 * before the card on a guest's link and on a sample, as high in the page as
 * it can be. Renders an inline script and nothing a guest sees.
 *
 * The script runs only when the HTML is parsed: a card reached by a client
 * navigation fetches its fonts as it always did.
 */
export default function CardFontsEarly({
  fontPairId,
  language,
}: {
  fontPairId: FontPairId;
  language: CardLanguage;
}): ReactElement {
  return (
    <script
      dangerouslySetInnerHTML={{ __html: cardFontsScript(cardFontLoads(fontPairId, language)) }}
    />
  );
}
