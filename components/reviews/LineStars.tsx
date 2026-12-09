import type { ReactElement } from "react";
import { StarIcon, type StarColours } from "@/components/reviews/StarIcon";
import { REVIEW_RATING_MAX, ratingLabel } from "@/lib/reviews/public";

/**
 * A review's stars at the size of a line of small text, for the one-line
 * reviews on the ad landing pages (ReviewTicker, DemoReviewLine): filled and
 * empty, as the review cards draw them, read out as "4 stars out of 5". A
 * review of 0 stars draws nothing at all. No hooks: the server and the
 * browser draw it the same. Imports only small modules (StarIcon,
 * lib/reviews/public.ts): /create and the demos never carry the review form.
 */
export default function LineStars({
  rating,
  colours,
}: {
  rating: number;
  colours: StarColours;
}): ReactElement | null {
  if (rating <= 0) {
    return null;
  }

  return (
    <span role="img" aria-label={ratingLabel(rating)} className="flex shrink-0 gap-px">
      {Array.from({ length: REVIEW_RATING_MAX }, (_, index) => (
        <StarIcon key={index} filled={index < rating} className="h-3 w-3" colours={colours} />
      ))}
    </span>
  );
}
