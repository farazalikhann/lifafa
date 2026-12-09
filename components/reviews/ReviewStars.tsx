import type { ReactElement } from "react";
import { StarIcon } from "@/components/reviews/StarIcon";
import { REVIEW_RATING_MAX } from "@/lib/reviews/form";
import { ratingLabel } from "@/lib/reviews/public";

/**
 * Stars, filled and empty: drawn in markup, no image to wait for. No hooks,
 * so the server pages and the client list both render it.
 *
 * Filled in gold-ink (5.5:1 on paper), empty as an outline in the field
 * colour, so filled and empty differ in shape as well as colour.
 */

/* The one star, in its own module so a page can draw stars without this one's import of the review form's rules. */
export { StarIcon, type StarColours } from "@/components/reviews/StarIcon";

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
