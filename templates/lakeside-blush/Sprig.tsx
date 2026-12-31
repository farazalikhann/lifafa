import type { ReactElement, ReactNode } from "react";
import { GARLAND } from "@/templates/lakeside-blush/art";
import styles from "@/templates/lakeside-blush/blush.module.css";
import type { BlushFonts } from "@/templates/lakeside-blush/shared";

/** Roses along a line, under a heading and at the card's end. */
export default function Sprig({ className = "", eager = false }: { className?: string; eager?: boolean }): ReactElement {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={GARLAND}
      alt=""
      width={1000}
      height={125}
      loading={eager ? undefined : "lazy"}
      decoding="async"
      draggable={false}
      className={`${styles.sprig} ${className}`}
    />
  );
}

/** A section's heading in the script, over the roses. */
export function SectionHead({ children, fonts, leading }: { children: ReactNode; fonts: BlushFonts; leading: number }): ReactElement {
  return (
    <header className={styles.head}>
      <h2 className={styles.heading} style={{ ...fonts.names, lineHeight: leading }}>
        {children}
      </h2>
      <Sprig />
    </header>
  );
}
