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

/* Warm taupe, with a faint light on its top left. */
const RIM_COLOR = "#cbbfae";
const RIM_LIGHT =
  "radial-gradient(120% 60% at 12% 4%, rgb(255 250 240 / 0.55), rgb(255 250 240 / 0) 60%)";

/**
 * A phone, drawn in markup alone, holding a template's picture on its screen:
 * how a design is shown in the gallery, standing in the panel's arch
 * (TemplateGalleryView). Placed by its parent's box: 60 percent of the
 * panel's width, centred, its top at 19 percent of the panel's height.
 * Nothing in it moves.
 *
 * The screen is 9:18, so the whole phone's height follows from its width,
 * and its foot stays above the panel's carved band at any card width.
 *
 * `fill` stands the same phone anywhere else, at any size (the home page's
 * "Everything on one card", components/landing/FeaturePhoneTour.tsx): as wide
 * as its parent, its corners in proportion to that width, the landing page's
 * phone shadow, and the screen in `screenRatio`. The gallery never passes it.
 */
export default function GalleryPhone({
  ground,
  children,
  fill = false,
  screenRatio = "9 / 18",
}: {
  /** The screen's colour until its picture arrives (or where there is none). */
  ground: string;
  /** The picture: a next/image with `fill`. With `fill` set here: whatever the screen holds. */
  children?: ReactNode;
  /** As wide as the parent, rather than placed in a gallery panel. */
  fill?: boolean;
  /** With `fill`: the screen's width to its height, as a CSS aspect-ratio. */
  screenRatio?: string;
}): ReactElement {
  if (fill) {
    return <FillPhone ground={ground} screenRatio={screenRatio}>{children}</FillPhone>;
  }

  return (
    <span
      className="absolute top-[19%] left-[20%] block w-[60%] rounded-[18px] shadow-[0_6px_14px_-2px_rgb(92_60_30/0.28),0_2px_4px_rgb(92_60_30/0.12)]"
      style={{
        padding: RIM_PADDING,
        backgroundColor: RIM_COLOR,
        backgroundImage: RIM_LIGHT,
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

/**
 * The phone as wide as its parent. The outer span is a size container, so the
 * corners are set in its width (cqw) and stay concentric at any size: 13
 * percent outside, less the rim's 2 inside it, less the bezel's 3.5 on the
 * screen. The rim's padding is 2 percent here, since its containing block is
 * the phone's own width rather than a panel's.
 */
function FillPhone({
  ground,
  screenRatio,
  children,
}: {
  ground: string;
  screenRatio: string;
  children?: ReactNode;
}): ReactElement {
  return (
    <span className="@container block w-full">
      <span
        className="lifafa-phone-shadow relative block w-full rounded-[13cqw]"
        style={{ padding: "2%", backgroundColor: RIM_COLOR, backgroundImage: RIM_LIGHT }}
      >
        <span className="block rounded-[11cqw] bg-[#1e1b18]" style={{ padding: BEZEL_PADDING }}>
          <span
            className="relative block w-full overflow-hidden rounded-[7.5cqw]"
            style={{ backgroundColor: ground, aspectRatio: screenRatio }}
          >
            {children}
            {/* The dynamic island, over whatever the screen holds. */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-[2.2%] left-1/2 block aspect-[7/2] w-[30%] -translate-x-1/2 rounded-full bg-[#1e1b18]"
            />
          </span>
        </span>
      </span>
    </span>
  );
}
