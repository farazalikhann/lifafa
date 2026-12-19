import type { ReactElement } from "react";
import styles from "@/templates/monisha-ivory/ivory.module.css";
import { LotusRule } from "@/templates/monisha-ivory/Motifs";

/**
 * The end of the card: the small lotus the arch ends on, and no words. The
 * reply form is the last thing this card says.
 */
export default function MonishaIvoryClosing(): ReactElement {
  return (
    <div aria-hidden="true" className={styles.closing}>
      <LotusRule />
    </div>
  );
}
