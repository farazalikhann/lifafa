"use client";

import { useEffect } from "react";
import { wishViewContent } from "@/lib/metaPixel";

/**
 * A birthday wish page landed on, for the ads: ViewContent with
 * content_category "birthday_wish" and the wish's price (lib/metaPixel.ts's
 * wishViewContent), once per page per tab. On /wishes, /wishes/demo and
 * /wishes/create; lib/metaPixel.ts holds it until the pixel is on the page
 * and sends it after the PageView. Renders nothing.
 */
export default function WishViewContent({ pricePaise }: { pricePaise: number }): null {
  useEffect(() => {
    wishViewContent(pricePaise);
  }, [pricePaise]);

  return null;
}
