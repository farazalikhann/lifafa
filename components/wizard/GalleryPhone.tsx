import type { ReactElement, ReactNode } from "react";

/*
  The phone's parts, in fractions of its own width. Padding in percent is
  measured against the containing block's width, so each layer's figure is
  worked out against the one it sits in: the rim's against the panel (the
  phone is 60 percent of it), the bezel's against the rim's inside.
    rim     2 percent of the phone    = 1.2 percent of the panel
    bezel   3.5 percent of the phone  = 3.5 / 96 of the rim's inside
*/
const RIM_PADDING = "1.2%";
const BEZEL_PADDING = `${(3.5 / 96) * 100}%`;

/**
 * A phone, drawn in markup alone, holding a template's picture on its screen:
 * how a design is shown in the gallery, standing in the panel's arch
 * (TemplateGalleryView). Placed by its parent's box: 60 percent of the
 * panel's width, centred, its top at 19 percent of the panel's height.
 * Nothing in it moves.
 *
 * The screen is 9:18, so the whole phone's height follows from its width,
 * and its foot stays above the panel's carved band at any card width.
 */
export default function GalleryPhone({
  ground,
  children,
}: {
  /** The screen's colour until its picture arrives (or where there is none). */
  ground: string;
  /** The picture: a next/image with `fill`. */
  children?: ReactNode;
}): ReactElement {
  return (
    <span
      className="absolute top-[19%] left-[20%] block w-[60%] rounded-[18px] shadow-[0_6px_14px_-2px_rgb(92_60_30/0.28),0_2px_4px_rgb(92_60_30/0.12)]"
      style={{
        padding: RIM_PADDING,
        /* Warm taupe, with a faint light on its top left. */
        backgroundColor: "#cbbfae",
        backgroundImage:
          "radial-gradient(120% 60% at 12% 4%, rgb(255 250 240 / 0.55), rgb(255 250 240 / 0) 60%)",
      }}
    >
      <span
        className="block rounded-[16px] bg-[#1e1b18]"
        style={{ padding: BEZEL_PADDING }}
      >
        <span
          className="relative block aspect-[9/18] w-full overflow-hidden rounded-[12px]"
          style={{ backgroundColor: ground }}
        >
          {children}
          {/* The dynamic island. */}
          <span className="absolute top-[2.2%] left-1/2 block aspect-[7/2] w-[30%] -translate-x-1/2 rounded-full bg-[#1e1b18]" />
        </span>
      </span>
    </span>
  );
}
