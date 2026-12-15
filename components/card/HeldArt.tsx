"use client";

import type { ComponentProps, CSSProperties, ReactElement } from "react";
import { useHeldBelow } from "@/hooks/useCoverOpen";

/**
 * A picture that is not asked for while the cover holds what is below the
 * card's first screen (useHeldBelow): drawn the same, with its box, and given
 * its file once the hold is let go. Anywhere else, a plain <img>.
 *
 * Its own client module, so a shared drawing (lib/ornaments) can use it
 * whether it is drawn on the server or in the browser.
 */
export function HeldImg({ src, ...rest }: ComponentProps<"img">): ReactElement {
  const held = useHeldBelow();

  /* The caller's own alt is in `rest`. */
  // eslint-disable-next-line @next/next/no-img-element
  return <img {...rest} src={held ? undefined : src} />;
}

/**
 * A shape cut from a mask file (lib/ornaments' maskOrnament), held the same
 * way: hidden, with its box, until the hold is let go, since without its
 * mask it would be a solid block of colour.
 */
export function HeldMask({
  mask,
  style,
  ...rest
}: Omit<ComponentProps<"span">, "style"> & { mask: string; style: CSSProperties }): ReactElement {
  const held = useHeldBelow();
  const image = held ? undefined : `url(${mask})`;

  return (
    <span
      {...rest}
      style={{ ...style, WebkitMaskImage: image, maskImage: image, visibility: held ? "hidden" : style.visibility }}
    />
  );
}
