import type { ReactElement } from "react";
import { preload } from "react-dom";

/** The vine's two files (globals.css draws the first below 640px, the second from 640px). */
const VINE_PHONE = "/decor/paper/paper-vine-phone.webp";
const VINE = "/decor/paper/paper-vine.webp";
const WIDE = "(min-width: 640px)";

/**
 * The faint embossed flower vine down the left and right edges of a page.
 * Purely decorative.
 *
 * Goes straight inside a `relative isolate` page wrapper and is absolute
 * within it, so it scrolls with the page and sits over the paper and under
 * everything else. The look is `.lifafa-strip` in globals.css.
 *
 * The strips carry no inline style: one style object shared by both is sent
 * from the server as a reference back into its own row, which left the second
 * strip waiting on that row while the page hydrated (React error #418 on
 * /create; see PageSlot).
 */
export default function SideStrips({ preloaded = true }: { preloaded?: boolean }): ReactElement {
  /*
    AT LOW PRIORITY. The strips run the page's full height, so a browser
    counted their picture as in view and fetched it at high priority, beside
    what the page is waiting for (the first card's frame on /create). Asked
    for here at low priority, the picture the stylesheet names a moment later
    is this same download; each preload carries the widths its file is drawn
    at, so a phone never fetches the wide one.
  */
  if (preloaded) {
    preload(VINE_PHONE, { as: "image", fetchPriority: "low", media: `not all and ${WIDE}` });
    preload(VINE, { as: "image", fetchPriority: "low", media: WIDE });
  }

  return (
    <>
      <span aria-hidden="true" className="lifafa-strip" data-side="left" />
      <span aria-hidden="true" className="lifafa-strip" data-side="right" />
    </>
  );
}
