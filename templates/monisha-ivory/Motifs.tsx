import type { ReactElement, ReactNode } from "react";
import styles from "@/templates/monisha-ivory/ivory.module.css";
import type { IvoryFonts } from "@/templates/monisha-ivory/shared";

/** The crimson and gold lotus at the head of the arch. */
export function Lotus({ className }: { className?: string }): ReactElement {
  return (
    <svg width="86" height="42" viewBox="0 0 120 60" aria-hidden="true" className={className}>
      <path d="M60,6 C68,22 74,36 60,48 C46,36 52,22 60,6 Z" fill="#A81C24" />
      <path d="M40,16 C52,22 56,36 48,48 C34,42 32,28 40,16 Z" fill="#C59B43" />
      <path d="M80,16 C68,22 64,36 72,48 C86,42 88,28 80,16 Z" fill="#C59B43" />
      <path d="M22,28 C34,30 40,40 36,50 C24,48 18,38 22,28 Z" fill="#A81C24" opacity="0.8" />
      <path d="M98,28 C86,30 80,40 84,50 C96,48 102,38 98,28 Z" fill="#A81C24" opacity="0.8" />
    </svg>
  );
}

/** The small lotus between two curved stems, which ends the arch and the card. */
export function LotusRule(): ReactElement {
  return (
    <svg width="150" height="34" viewBox="0 0 180 40" aria-hidden="true">
      <path d="M90,6 C96,16 100,26 90,34 C80,26 84,16 90,6 Z" fill="#A81C24" />
      <path d="M74,14 C82,18 85,26 78,34 C68,30 68,20 74,14 Z" fill="#C59B43" />
      <path d="M106,14 C98,18 95,26 102,34 C112,30 112,20 106,14 Z" fill="#C59B43" />
      <path d="M15,24 Q45,10 64,26" fill="none" stroke="#A81C24" strokeWidth="1.5" />
      <path d="M165,24 Q135,10 116,26" fill="none" stroke="#A81C24" strokeWidth="1.5" />
    </svg>
  );
}

/** A section's small gold line between two rules, over its heading. */
export function SectionHead({
  kicker,
  children,
  fonts,
}: {
  kicker: string;
  children: ReactNode;
  fonts: IvoryFonts;
}): ReactElement {
  return (
    <header className={styles.head}>
      <p className={styles.kicker} style={fonts.label}>
        <span aria-hidden="true" className={styles.kickerRule} />
        {kicker}
        <span aria-hidden="true" className={styles.kickerRule} />
      </p>
      <h2 className={styles.heading} style={fonts.heading}>
        {children}
      </h2>
    </header>
  );
}
