import type { ReactElement } from "react";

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
export default function SideStrips(): ReactElement {
  return (
    <>
      <span aria-hidden="true" className="lifafa-strip" data-side="left" />
      <span aria-hidden="true" className="lifafa-strip" data-side="right" />
    </>
  );
}
