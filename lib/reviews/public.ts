import type { ReviewSource } from "@/lib/reviews/form";

/**
 * A review as the public pages show it, and how many each shows.
 *
 * Plain module with no server imports: the list on /reviews is a client
 * component that adds pages to what the server rendered.
 */

/** How many reviews the home page's Reviews section shows. */
export const HOME_REVIEWS_COUNT = 6;

/** How many /reviews shows at first, and how many each "Show more" adds. */
export const REVIEWS_PAGE_SIZE = 20;

export interface PublicReview {
  id: string;
  name: string;
  /** 0 to 5. */
  rating: number;
  body: string;
  /**
   * "December 2026", in India's time, worked out on the server: the month a
   * WhatsApp review was received, or the month a website review was posted.
   */
  monthYear: string;
  /** A WhatsApp review carries a small "Shared on WhatsApp" tag. */
  source: ReviewSource;
}

/** What the stars say to a screen reader. */
export function ratingLabel(rating: number): string {
  if (rating === 0) {
    return "No stars";
  }

  return rating === 1 ? "1 star out of 5" : `${rating} stars out of 5`;
}
