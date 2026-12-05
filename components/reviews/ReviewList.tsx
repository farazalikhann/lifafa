"use client";

import { useEffect, useRef, useState, type ReactElement } from "react";
import ReviewCard from "@/components/reviews/ReviewCard";
import { SECONDARY_BUTTON } from "@/components/landing/styles";
import { moreReviews } from "@/lib/reviews/actions";
import type { PublicReview } from "@/lib/reviews/public";

/**
 * Every visible review on /reviews: the first page as the server rendered it,
 * then 20 more for each "Show more".
 *
 * Nothing is fetched on load. "Show more" asks the server action for the next
 * page after the ones on screen. After a new review is posted the server
 * renders the first page again; the pages added here stay, and a review that
 * appears in both is shown once.
 */

interface Added {
  reviews: PublicReview[];
  hasMore: boolean;
}

export default function ReviewList({
  initial,
  hasMore: initialHasMore,
}: {
  initial: PublicReview[];
  hasMore: boolean;
}): ReactElement {
  const [added, setAdded] = useState<Added | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /* The first card of the page just added, focused once it is on screen. */
  const [focusId, setFocusId] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const seen = new Set<string>();
  const shown = [...initial, ...(added?.reviews ?? [])].filter((review) => {
    if (seen.has(review.id)) {
      return false;
    }

    seen.add(review.id);
    return true;
  });

  const hasMore = added === null ? initialHasMore : added.hasMore;

  useEffect(() => {
    if (focusId === null) {
      return;
    }

    listRef.current
      ?.querySelector<HTMLElement>(`[data-review-id="${focusId}"]`)
      ?.focus({ preventScroll: false });
    setFocusId(null);
  }, [focusId]);

  async function showMore(): Promise<void> {
    if (loading) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const result = await moreReviews(shown.length);

      if (!result.ok) {
        setError(result.error);
        return;
      }

      const fresh = result.reviews.filter((review) => !seen.has(review.id));

      setAdded((current) => ({
        reviews: [...(current?.reviews ?? []), ...fresh],
        hasMore: result.hasMore,
      }));

      if (fresh.length > 0) {
        setFocusId(fresh[0].id);
      }
    } catch {
      setError("Could not load more reviews. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <ul ref={listRef} role="list" className="grid list-none gap-4 sm:grid-cols-2 lg:gap-5">
        {shown.map((review) => (
          <li
            key={review.id}
            data-review-id={review.id}
            tabIndex={-1}
            className="rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[var(--paper-emerald)]"
          >
            <ReviewCard review={review} />
          </li>
        ))}
      </ul>

      {hasMore || error !== null ? (
        <div className="mt-8 flex flex-col items-center gap-3">
          {error !== null ? (
            <p role="alert" className="text-sm font-medium text-[var(--paper-no)]">
              {error}
            </p>
          ) : null}
          {hasMore ? (
            <button
              type="button"
              disabled={loading}
              onClick={() => void showMore()}
              className={`${SECONDARY_BUTTON} disabled:opacity-70`}
            >
              {loading ? "Loading..." : "Show more"}
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
