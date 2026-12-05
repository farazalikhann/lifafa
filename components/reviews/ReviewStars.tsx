import type { ReactElement } from "react";
import { REVIEW_RATING_MAX } from "@/lib/reviews/form";
import { ratingLabel } from "@/lib/reviews/public";

/**
 * Stars, filled and empty: drawn in markup, no image to wait for. No hooks,
 * so the server pages and the client list both render it.
 *
 * Filled in gold-ink (5.5:1 on paper), empty as an outline in the field
 * colour, so filled and empty differ in shape as well as colour.
 */

const STAR_PATH =
  "M10 1.7l2.46 5.2 5.64.72-4.15 3.92 1.05 5.6L10 14.4l-5 2.74 1.05-5.6L1.9 7.62l5.64-.72L10 1.7z";

export interface StarColours {
  filled: string;
  empty: string;
}

/** The paper pages' colours. /admin, which has no paper colours, passes its own. */
const PAPER_STARS: StarColours = { filled: "text-[var(--paper-gold-ink)]", empty: "text-[var(--paper-field)]" };

export function StarIcon({
  filled,
  className = "h-5 w-5",
  colours = PAPER_STARS,
}: {
  filled: boolean;
  className?: string;
  colours?: StarColours;
}): ReactElement {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      className={`shrink-0 ${className} ${filled ? colours.filled : colours.empty}`}
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinejoin="round"
    >
      <path d={STAR_PATH} />
    </svg>
  );
}

/** A review's stars, 0 to 5, read out as "4 stars out of 5" or "No stars". */
export default function ReviewStars({
  rating,
  className = "",
}: {
  rating: number;
  className?: string;
}): ReactElement {
  return (
    <span role="img" aria-label={ratingLabel(rating)} className={`flex gap-0.5 ${className}`}>
      {Array.from({ length: REVIEW_RATING_MAX }, (_, index) => (
        <StarIcon key={index} filled={index < rating} />
      ))}
    </span>
  );
}
