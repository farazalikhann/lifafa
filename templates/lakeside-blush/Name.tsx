import type { ReactElement } from "react";
import styles from "@/templates/lakeside-blush/blush.module.css";
import { nameParts, nameSize } from "@/templates/lakeside-blush/shared";

/**
 * One name on its line, as large as it fits. A pet name written after it in
 * brackets, "Priyanka (Pia)", stands beside it, smaller, on the same line.
 */
export default function LakesideBlushName({ children }: { children: string }): ReactElement {
  const { name, pet } = nameParts(children);

  /* The pet name is under half as large, so it counts for half its letters. */
  return (
    <span style={{ fontSize: nameSize(pet === null ? name : name + pet.slice(0, Math.ceil(pet.length / 2) + 1)) }}>
      {name}
      {pet !== null ? <span className={styles.pet}> ({pet})</span> : null}
    </span>
  );
}
