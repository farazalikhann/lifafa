/**
 * A review as the public pages show it, and how many each shows.
 *
 * Plain module with no server imports: the list on /reviews is a client
 * component that adds pages to what the server rendered.
 */

/** The most stars a review can have; lib/reviews/form.ts passes it on to the form. */
export const REVIEW_RATING_MAX = 5;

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
   * "December 2026", in India's time, worked out on the server: the month an
   * admin-added review was received, or the month a website review was posted.
   */
  monthYear: string;
  /**
   * The small tag on the card, "Shared on WhatsApp", "Shared in person" or
   * "Shared on a call", for a review the admin added with its source shown;
   * otherwise null and no tag. Worked out on the server, so a card whose
   * source is not shown is never sent it.
   */
  tag: string | null;
}

/**
 * A pinned review as the ad landing pages show it in one line: the ticker on
 * /create's gallery (components/reviews/ReviewTicker.tsx) and the line in a
 * live demo's bar (components/invite/DemoReviewLine.tsx). The quote is
 * already cut on the server (lib/reviews/quote.ts), so a page is sent only
 * the words it shows.
 */
export interface ShortReview {
  id: string;
  name: string;
  /** 0 to 5; 0 draws no stars. */
  rating: number;
  /** The review in one line, cut with "…" where it was longer. */
  quote: string;
}

/** What the stars say to a screen reader. */
export function ratingLabel(rating: number): string {
  if (rating === 0) {
    return "No stars";
  }

  return rating === 1 ? "1 star out of 5" : `${rating} stars out of 5`;
}
