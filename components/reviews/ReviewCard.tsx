import type { ReactElement } from "react";
import ReviewStars from "@/components/reviews/ReviewStars";
import { CARD } from "@/components/landing/styles";
import type { PublicReview } from "@/lib/reviews/public";

/**
 * One review: its stars, the text, the name, and the month and year it was
 * written (for one the admin added, the month it was received). A review the
 * admin added carries a small tag beside its stars ("Shared on WhatsApp",
 * "Shared in person", "Shared on a call") unless they turned it off. A paper card with a gold hairline, as the landing page's cards
 * are. No hooks, so the home page (a server component) and the list on
 * /reviews (a client component) both render it.
 */
export default function ReviewCard({ review }: { review: PublicReview }): ReactElement {
  return (
    <figure className={`${CARD} flex h-full flex-col p-6`}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <ReviewStars rating={review.rating} />
        {review.tag !== null ? (
          <span className="rounded-full border border-[var(--paper-hairline)] bg-[var(--paper-washi)] px-2.5 py-0.5 text-xs leading-5 font-medium whitespace-nowrap text-[var(--paper-muted)]">
            {review.tag}
          </span>
        ) : null}
      </div>
      <blockquote className="mt-4 flex-1 text-base leading-[1.65] break-words whitespace-pre-line text-[var(--paper-ink)]">
        <p>{review.body}</p>
      </blockquote>
      <figcaption className="mt-5 border-t border-[var(--paper-hairline)] pt-4 text-sm leading-snug">
        <span className="font-semibold break-words text-[var(--paper-ink)]">{review.name}</span>
        {review.monthYear.length > 0 ? (
          <span className="text-[var(--paper-muted)]">
            {" · "}
            {review.monthYear}
          </span>
        ) : null}
      </figcaption>
    </figure>
  );
}
