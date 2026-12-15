import type { CSSProperties, ReactElement, ReactNode } from "react";
import { HeldImg, HeldMask } from "@/components/card/HeldArt";
import {
  calligraphyAlt,
  calligraphyAspect,
  calligraphyMask,
  calligraphySrc,
  CALLIGRAPHY_INK,
  type CalligraphyId,
} from "@/lib/calligraphy";

/**
 * The shell every ornament in every pack is drawn inside, and the props they
 * all take.
 *
 * THIS FILE EXISTS BECAUSE THE THIRD PACK ARRIVED. It was private to
 * lib/ornaments/muslim.tsx, copied once into lib/ornaments/hindu.tsx with a
 * note saying that when a third pack landed both belonged in a shared module —
 * four landed at once, and six copies of a 40-line component is how six
 * ornament packs quietly stop looking like each other. Nothing here is new; it
 * is the Muslim shell, unchanged, with the Hindu file's `r2` beside it.
 *
 * Every ornament is stroke based line art drawn with `currentColor`, so a
 * caller colours it by setting `color` on the wrapper and it inherits the
 * card's accent.
 */

/** Rendered size of an ornament's larger dimension when the caller says nothing. */
const DEFAULT_SIZE = 64;

/** Two places is finer than a subpixel at these sizes, and keeps the markup short. */
export function r2(value: number): number {
  return Math.round(value * 100) / 100;
}

interface OrnamentProps {
  /**
   * Rendered size in px of the ornament's *larger* dimension.
   *
   * Sizing the long side rather than a fixed square is what lets a 6.7:1 vine
   * border and a 0.55:1 lantern share one prop: at `size` 64 the border comes
   * out 64x10 and the lantern 35x64, and both are drawn to hold up there.
   *
   * Ignored when `className` is supplied — that branch hands sizing to CSS.
   */
  size?: number;
  /**
   * Stable id fragment, used to build the unique ids that SVG filters need.
   *
   * Supplied by the caller rather than generated, and never from Math.random
   * or the clock: two renders of the same ornament in the same place have to
   * emit byte-identical markup or hydration reports a mismatch.
   */
  instanceId: string;
  /**
   * Sizes the svg through CSS instead of width/height attributes.
   *
   * Used where an ornament has to stretch to a box whose size it cannot know —
   * the arches framing a cover are the only such case today.
   */
  className?: string;
  preserveAspectRatio?: string;
  style?: CSSProperties;
  /**
   * Overrides the ornament's authored stroke weight, in viewBox units.
   *
   * Stroke scales with the drawing, which is right nearly everywhere: an
   * ornament is meant to look like the same pen drew it at 30px and at 64px.
   * It stops being right the moment one is blown up far past the sizes it was
   * authored for. This is the escape hatch for that case and nothing else.
   */
  strokeWidth?: number;
  /**
   * The ground this ornament is being laid on, light or dark.
   *
   * Meaningless to every drawn ornament here and read only by the calligraphy:
   * those are photographs of lettering, so the ink is fixed in the file rather
   * than taken from `currentColor` like every stroke in this package, and the
   * only way one can be both black and white is to be told which. Defaults to
   * dark wherever it is not passed, which is the editor's chip panel.
   */
  ground?: "light" | "dark";
}

export type Ornament = (props: OrnamentProps) => ReactElement;

/**
 * Shared svg shell.
 *
 * `aspect` is the drawing's width over its height, and is what turns the single
 * `size` prop into the right pair of dimensions for shapes as different as a
 * tall lantern and a wide garland.
 */
export function Frame({
  viewBox,
  aspect,
  size = DEFAULT_SIZE,
  strokeWidth,
  className,
  preserveAspectRatio,
  style,
  children,
}: {
  viewBox: string;
  aspect: number;
  size?: number;
  strokeWidth: number;
  className?: string;
  preserveAspectRatio?: string;
  style?: CSSProperties;
  children: ReactNode;
}): ReactElement {
  /* CSS sizing and attribute sizing are mutually exclusive, never both. */
  const dimensions =
    className === undefined
      ? {
          width: r2(aspect >= 1 ? size : size * aspect),
          height: r2(aspect >= 1 ? size / aspect : size),
        }
      : {};

  return (
    <svg
      viewBox={viewBox}
      {...dimensions}
      className={className}
      style={style}
      preserveAspectRatio={preserveAspectRatio}
      role="presentation"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

/**
 * A closed regular polygon. `rotationDeg` 0 puts the first vertex straight up.
 *
 * Lifted here with the shell because more than one pack needs it now — the
 * Muslim geometric star and the Jain siddhashila are the same construction.
 */
export function polygonPath(
  cx: number,
  cy: number,
  sides: number,
  radius: number,
  rotationDeg: number,
): string {
  const start = (rotationDeg * Math.PI) / 180 - Math.PI / 2;
  const step = (Math.PI * 2) / sides;
  const points: string[] = [];

  for (let index = 0; index < sides; index += 1) {
    const angle = start + index * step;
    points.push(
      `${r2(cx + radius * Math.cos(angle))} ${r2(cy + radius * Math.sin(angle))}`,
    );
  }

  return `M ${points.join(" L ")} Z`;
}

/**
 * A closed ring of outward bulging arcs — a flower head seen face on.
 *
 * `curvature` is each arc's radius as a fraction of the chord it spans. Above
 * 0.5 is drawable; the closer to 0.5, the deeper the petal. Points are walked
 * in increasing angle, which with y pointing down is clockwise on screen, so
 * sweep flag 1 bulges every arc away from the centre.
 *
 * Three packs draw a lotus and one draws a marigold, so this is shared rather
 * than copied four times.
 */
export function flowerPath(
  cx: number,
  cy: number,
  radius: number,
  petals: number,
  curvature: number,
): string {
  const step = (Math.PI * 2) / petals;
  const at = (index: number): readonly [number, number] => {
    const angle = index * step - Math.PI / 2;

    return [
      r2(cx + radius * Math.cos(angle)),
      r2(cy + radius * Math.sin(angle)),
    ];
  };

  const [startX, startY] = at(0);
  let d = `M ${startX} ${startY}`;

  for (let index = 1; index <= petals; index += 1) {
    const [previousX, previousY] = at(index - 1);
    const [x, y] = at(index);
    const arcR = r2(Math.hypot(x - previousX, y - previousY) * curvature);

    d += ` A ${arcR} ${arcR} 0 0 1 ${x} ${y}`;
  }

  return `${d} Z`;
}

/**
 * A pointed leaf, as a closed outline of two quadratics either side of the
 * base-to-tip line.
 *
 * `controlSpread` is the control offset, NOT the leaf's half width: a quadratic
 * only reaches half way to its control, so a leaf three units wide either side
 * is authored by passing six.
 */
export function leafPath(
  baseX: number,
  baseY: number,
  tipX: number,
  tipY: number,
  controlSpread: number,
): string {
  const runX = tipX - baseX;
  const runY = tipY - baseY;
  const length = Math.hypot(runX, runY);
  const offsetX = (runY / length) * controlSpread;
  const offsetY = (-runX / length) * controlSpread;
  const midX = (baseX + tipX) / 2;
  const midY = (baseY + tipY) / 2;

  return [
    `M ${r2(baseX)} ${r2(baseY)}`,
    `Q ${r2(midX + offsetX)} ${r2(midY + offsetY)} ${r2(tipX)} ${r2(tipY)}`,
    `Q ${r2(midX - offsetX)} ${r2(midY - offsetY)} ${r2(baseX)} ${r2(baseY)}`,
    "Z",
  ].join(" ");
}

/**
 * A point on a quadratic cord, for hanging things that must sit exactly on a
 * drawn string rather than near it.
 */
export function pointOnCord(
  start: readonly [number, number],
  control: readonly [number, number],
  end: readonly [number, number],
  t: number,
): readonly [number, number] {
  const inverse = 1 - t;
  const x =
    inverse * inverse * start[0] + 2 * inverse * t * control[0] + t * t * end[0];
  const y =
    inverse * inverse * start[1] + 2 * inverse * t * control[1] + t * t * end[1];

  return [r2(x), r2(y)];
}

/** The `d` of a quadratic cord, from the same three points. */
export function cordPath(
  start: readonly [number, number],
  control: readonly [number, number],
  end: readonly [number, number],
): string {
  return `M ${start[0]} ${start[1]} Q ${control[0]} ${control[1]} ${end[0]} ${end[1]}`;
}

/**
 * A piece of calligraphy, as an Ornament.
 *
 * Here rather than in either pack because both packs have some now — Arabic in
 * lib/ornaments/muslim.tsx and Devanagari in lib/ornaments/hindu.tsx — and the
 * second copy of this was the moment to move it, which is the same reason the
 * Frame above is in this file at all.
 *
 * Every other ornament in the two packs is a path table stroked in
 * `currentColor`, which is what lets the card hand it an accent. These are
 * photographs of lettering, so they have no stroke to colour: the ink is fixed
 * at the point of publishing and each is published twice. `ground` is how one
 * is told which card it is standing on, and lib/calligraphy.ts is where the
 * card's own background decides it rather than the guest's system theme.
 *
 * Sized off the same `size` prop as the rest, which measures the longer side —
 * here always the width, since every crop is wider than it is tall.
 *
 * `instanceId`, `strokeWidth` and `preserveAspectRatio` are taken and ignored.
 * They exist so an svg can build filter ids and tune its pen, and an img has
 * neither. Taking them anyway keeps these the same shape as every other
 * Ornament, which is what lets a pack hold them in the same list.
 *
 * The only ornaments in the app with a real `alt` rather than an empty one. The
 * rest are pictures on the card and a guest loses nothing by not being told
 * they are there; these are lines that are read. In the editor's chips the alt
 * says nothing anyway — the span the grid wraps every drawing in is
 * aria-hidden, and each chip carries its own visible label.
 *
 * `loading="lazy"` because a pack can now offer nine of these at once, and a
 * host opening the panel should not be made to fetch every one of them before
 * they have scrolled to it.
 */
/**
 * An ornament that is a picture rather than a drawing: a cut-out published by
 * scripts/cut-flowers.mjs, in its own colours.
 *
 * The same shape as every drawn Ornament, so a pack can swap one in for a
 * line-art drawing without its placer, its chip or its layer learning the
 * difference — and swap back, which is what happens to any picture that fails
 * its cut. `size` measures the longer side, as it does everywhere; `className`
 * hands sizing to CSS, the way the full-width top border uses it. The svg-only
 * props are taken and ignored, as the calligraphy's are.
 *
 * Empty alt and aria-hidden: these are decoration, like the drawings they
 * replace. Not lazy, unlike the calligraphy — a chosen one sits in the first
 * screen and is preloaded besides.
 */
export function imageOrnament(src: string, aspect: number): Ornament {
  /* Held while the cover waits, when it is below the card's first screen. See HeldImg. */
  const Picture: Ornament = ({ size = DEFAULT_SIZE, className, style }) => (
    <HeldImg
      src={src}
      alt=""
      aria-hidden="true"
      decoding="async"
      width={
        className === undefined
          ? Math.round(aspect >= 1 ? size : size * aspect)
          : undefined
      }
      height={
        className === undefined
          ? Math.round(aspect >= 1 ? size / aspect : size)
          : undefined
      }
      className={className ?? "block max-w-none select-none"}
      style={style}
    />
  );

  return Picture;
}

/**
 * An ornament that is a shape rather than a picture or a drawing: one file
 * whose alpha is the line work, published by scripts/cut-flowers.mjs, laid
 * over a block of `currentColor` as a CSS mask. It takes its wrapper's colour
 * as every drawing does, so it is the card's accent on the card and the
 * editor's ink on a tile. The calligraphy below is cut the same way, and
 * filled with an ink of its own.
 *
 * Decoration: aria-hidden and no label. `size` measures the longer side;
 * `className` hands sizing to CSS, and the shape keeps its own proportions.
 */
export function maskOrnament(mask: string, aspect: number): Ornament {
  /* Held like a picture, hidden with its box, while the cover waits. See HeldMask. */
  const Shape: Ornament = ({ size = DEFAULT_SIZE, className, style }) => (
    <HeldMask
      mask={mask}
      aria-hidden="true"
      className={className ?? "block"}
      style={{
        display: "block",
        aspectRatio: String(aspect),
        ...(className === undefined
          ? { width: Math.round(aspect >= 1 ? size : size * aspect) }
          : null),
        backgroundColor: "currentColor",
        WebkitMaskSize: "100% 100%",
        maskSize: "100% 100%",
        WebkitMaskRepeat: "no-repeat",
        maskRepeat: "no-repeat",
        ...style,
      }}
    />
  );

  return Shape;
}

export function calligraphyOrnament(id: CalligraphyId): Ornament {
  const mask = calligraphyMask(id);

  /*
    A piece published as a shape: a block of ink cut to the lettering by a
    CSS mask. ONE PLAIN INK, on every tradition's card: soft black on a light
    ground and warm white on a dark one (CALLIGRAPHY_INK), chosen by `ground`
    and by nothing else. Not `currentColor`, so no wrapper's colour, accent
    or text pair reaches it, and set after the caller's style, so that cannot
    either. Its height comes
    from its own proportions, so it sizes exactly as the picture it replaced.
    The -webkit- properties are for the Android WebViews and older Safari that
    still want them. A span with role="img" and a label, because a mask has no
    alt of its own and these are lines that are read.
  */
  if (mask !== null) {
    const Shape: Ornament = ({ size = 120, className, style, ground = "dark" }) => (
      <span
        role="img"
        aria-label={calligraphyAlt(id)}
        className={className ?? "block"}
        style={{
          display: "block",
          aspectRatio: String(calligraphyAspect(id)),
          ...(className === undefined ? { width: Math.round(size) } : null),
          WebkitMaskImage: `url(${mask})`,
          maskImage: `url(${mask})`,
          WebkitMaskSize: "100% 100%",
          maskSize: "100% 100%",
          WebkitMaskRepeat: "no-repeat",
          maskRepeat: "no-repeat",
          ...style,
          backgroundColor: CALLIGRAPHY_INK[ground],
        }}
      />
    );

    return Shape;
  }

  const Panel: Ornament = ({ size = 120, className, style, ground = "dark" }) => (
    <img
      src={calligraphySrc(id, ground)}
      alt={calligraphyAlt(id)}
      decoding="async"
      loading="lazy"
      width={className === undefined ? Math.round(size) : undefined}
      height={
        className === undefined
          ? Math.round(size / calligraphyAspect(id))
          : undefined
      }
      className={className ?? "block max-w-none"}
      style={style}
    />
  );

  return Panel;
}
