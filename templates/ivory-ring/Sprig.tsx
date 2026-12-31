import type { ReactElement, ReactNode } from "react";
import { SPRIG } from "@/templates/ivory-ring/art";
import styles from "@/templates/ivory-ring/ring.module.css";
import type { RingFonts } from "@/templates/ivory-ring/shared";

/** Two small rings between two sprigs of jasmine, under a heading and at the card's end. */
export default function Sprig({ className = "" }: { className?: string }): ReactElement {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={SPRIG}
      alt=""
      width={1100}
      height={127}
      loading="lazy"
      decoding="async"
      draggable={false}
      className={`${styles.sprig} ${className}`}
    />
  );
}

/** A section's heading in the script, over the sprig. */
export function SectionHead({ children, fonts, leading }: { children: ReactNode; fonts: RingFonts; leading: number }): ReactElement {
  return (
    <header className={styles.head}>
      <h2 className={styles.heading} style={{ ...fonts.names, lineHeight: leading }}>
        {children}
      </h2>
      <Sprig />
    </header>
  );
}
