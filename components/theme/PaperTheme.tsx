import type { ReactElement, ReactNode } from "react";
import { paperSans } from "@/components/theme/fonts";
import PageSlot from "@/components/theme/PageSlot";
import SideStrips from "@/components/landing/SideStrips";

/**
 * The light theme for a host page: washi ivory, emerald and gold, Manrope for
 * text (DESIGN.md). Every component inside that reads the product's tokens
 * turns light with it; see `.lifafa-paper` in globals.css.
 *
 * Never around a guest's invitation (/i), a sample (/demo) or /admin. A card
 * drawn inside a host page sits in `.lifafa-card-scope`, which puts back what
 * the card would otherwise inherit from here.
 *
 * Every page gets the paper (the `.lifafa-paper` background) and the faint
 * embossed vine down both edges (SideStrips), absolute so it scrolls with the
 * page. The wrapper is its own stacking context and the strips sit at z-index
 * -1 in it, so they are drawn over the paper and under everything else,
 * panels and bars included. overflow-x clip keeps the strips, pushed a little
 * off the screen on a phone, from ever widening the page.
 */
export default function PaperTheme({
  children,
  className = "",
  preloadStrips = true,
}: {
  children: ReactNode;
  className?: string;
  /**
   * Whether the vine's picture is asked for ahead (SideStrips). Off for the
   * site's 404 (app/not-found.tsx), which Next draws on the server into
   * every page's payload, shown or not: its hint fetched the vine on every
   * guest's card and sample, where nothing draws it.
   */
  preloadStrips?: boolean;
}): ReactElement {
  return (
    <div
      className={`lifafa-paper ${paperSans.variable} relative isolate min-h-screen overflow-x-clip ${className}`}
    >
      <SideStrips preloaded={preloadStrips} />
      {/* Not straight inside the <div>: see PageSlot. */}
      <PageSlot>{children}</PageSlot>
    </div>
  );
}
