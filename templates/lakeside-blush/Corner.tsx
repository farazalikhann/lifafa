import type { ReactElement } from "react";
import { CORNER } from "@/templates/lakeside-blush/art";
import styles from "@/templates/lakeside-blush/blush.module.css";

export type CornerPlace = "topLeft" | "topRight" | "bottomLeft" | "bottomRight";

/** Lilies and roses in one corner of whatever holds it. */
export default function Corner({
  at,
  className = "",
  eager = false,
}: {
  at: CornerPlace;
  className?: string;
  eager?: boolean;
}): ReactElement {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={CORNER}
      alt=""
      width={636}
      height={640}
      loading={eager ? undefined : "lazy"}
      decoding="async"
      draggable={false}
      className={`${styles.corner} ${styles[at]} ${className}`}
    />
  );
}
