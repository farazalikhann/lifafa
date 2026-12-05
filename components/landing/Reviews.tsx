import type { ReactElement } from "react";
import Link from "next/link";
import ReviewCard from "@/components/reviews/ReviewCard";
import WriteReviewLink from "@/components/reviews/WriteReviewLink";
import SectionRule from "@/components/landing/SectionRule";
import {
  EYEBROW,
  SECONDARY_BUTTON,
  SECTION_HEADING,
  SECTION_X,
  SECTION_Y,
  TEXT_LINK,
} from "@/components/landing/styles";
import { HOME_REVIEWS_COUNT } from "@/lib/reviews/public";
import { getPublicReviews } from "@/lib/reviews/read";

/**
 * The home page's Reviews section, between Features and Pricing: up to six
 * visible reviews (written on /reviews, or added by the admin and tagged with
 * where they came from),
 * pinned first, then "Read all reviews" and "Write a review". A server
 * component.
 *
 * Read when the page is built or rebuilt after a change (lib/reviews/read.ts),
 * so the page stays static and the browser fetches nothing for it. With no visible
 * review, or when they could not be read, it renders nothing at all, its
 * SectionRule included, so the page closes up around it.
 *
 * On a phone the cards are a row that scrolls sideways, one card with the
 * next peeking; from 640px a grid, 2 then 3 across.
 */
export default async function Reviews(): Promise<ReactElement | null> {
  const reviews = await getPublicReviews(0, HOME_REVIEWS_COUNT);

  if (reviews === null || reviews.length === 0) {
    return null;
  }

  return (
    <>
      <SectionRule />
      <div className="relative [&>section]:relative">
        <section aria-labelledby="reviews-heading" className={`${SECTION_X} ${SECTION_Y}`}>
          <div className="mx-auto max-w-[70rem]">
            <div className="text-center">
              <p className={EYEBROW}>Reviews</p>
              <h2 id="reviews-heading" className={`mt-3 ${SECTION_HEADING}`}>
                What families say
              </h2>
            </div>

            <ul
              role="list"
              className="-mx-5 mt-10 flex snap-x snap-mandatory scroll-px-5 list-none gap-4 overflow-x-auto overscroll-x-contain px-5 pb-3 sm:mx-0 sm:grid sm:snap-none sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:mt-14 lg:grid-cols-3 lg:gap-5"
            >
              {reviews.map((review) => (
                <li
                  key={review.id}
                  className="w-[85%] max-w-[22rem] shrink-0 snap-start sm:w-auto sm:max-w-none"
                >
                  <ReviewCard review={review} />
                </li>
              ))}
            </ul>

            <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 lg:mt-12">
              <Link href="/reviews" prefetch={false} className={SECONDARY_BUTTON}>
                Read all reviews
              </Link>
              <WriteReviewLink href="/reviews#write" className={TEXT_LINK}>
                Write a review
              </WriteReviewLink>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
