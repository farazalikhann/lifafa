import type { Metadata } from "next";
import type { ReactElement } from "react";
import Link from "next/link";
import Logo from "@/components/Logo";
import LegalFooter from "@/components/legal/LegalFooter";
import {
  EYEBROW,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
  SECTION_LEAD,
} from "@/components/landing/styles";
import ChooseDesignLink from "@/components/reviews/ChooseDesignLink";
import ReviewForm from "@/components/reviews/ReviewForm";
import ReviewList from "@/components/reviews/ReviewList";
import WriteReviewLink from "@/components/reviews/WriteReviewLink";
import PaperTheme from "@/components/theme/PaperTheme";
import { REVIEWS_PAGE_SIZE } from "@/lib/reviews/public";
import { getPublicReviews } from "@/lib/reviews/read";
import { marketingShare } from "@/lib/shareImage";

const TITLE = "Reviews · Lifafa";
const DESCRIPTION =
  "What families say about their Lifafa invitations, and a form to write your own review.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/reviews" },
  ...marketingShare(TITLE, DESCRIPTION, "/reviews"),
};

/**
 * /reviews: every visible review, pinned first and then newest first, 20 at a
 * time with "Show more", and the form at #write.
 *
 * Static like the home page: the first page of reviews is read when the page
 * is built or refreshed (lib/reviews/read.ts), and a new review or an admin
 * change refreshes it. A failed read shows a line in place of the list and
 * leaves the form working.
 *
 * "Choose your design" is the main button, at the top and again under the
 * list: many readers come from the reviews' ticker on /create's gallery
 * (components/reviews/ReviewTicker.tsx) and are on their way back to it.
 * "Write a review" is the second button beside it.
 *
 * In the light theme (DESIGN.md), laid out like the policy pages: the
 * wordmark home, a centred heading, then the content in one column on a phone.
 * No Review or AggregateRating structured data, on purpose.
 */
export default async function ReviewsPage(): Promise<ReactElement> {
  /* One more than a page, to know whether "Show more" has anything to show. */
  const firstPage = await getPublicReviews(0, REVIEWS_PAGE_SIZE + 1);
  const reviews = firstPage?.slice(0, REVIEWS_PAGE_SIZE) ?? [];
  const hasMore = (firstPage?.length ?? 0) > REVIEWS_PAGE_SIZE;

  return (
    <PaperTheme className="flex flex-col">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[50vh]"
        style={{
          background:
            "radial-gradient(ellipse 70% 50% at 50% 0%, var(--lifafa-bloom), transparent 70%)",
        }}
      />

      <header className="relative z-10 px-5 py-6 sm:px-8">
        <Link
          href="/"
          className="inline-flex items-center rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--lifafa-marigold)]"
        >
          <Logo />
        </Link>
      </header>

      <main className="relative z-10 flex-1 px-5 pt-4 pb-20 sm:px-14 sm:pt-8 lg:px-24">
        <div className="mx-auto w-full max-w-[56rem]">
          <div className="text-center">
            <p className={EYEBROW}>Reviews</p>
            <h1 className="mt-3 font-[family-name:var(--paper-display)] text-[clamp(2.125rem,7vw,3rem)] leading-[1.1] font-semibold tracking-[-0.02em] text-balance text-[var(--paper-ink)]">
              What families say
            </h1>
            <p className={`mx-auto mt-4 max-w-[30rem] ${SECTION_LEAD}`}>
              Read what others say about their invitations, or write your own.
            </p>
            <div className="mx-auto mt-7 flex max-w-[20rem] flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
              <ChooseDesignLink className={PRIMARY_BUTTON} />
              <WriteReviewLink href="#write" className={SECONDARY_BUTTON}>
                Write a review
              </WriteReviewLink>
            </div>
          </div>

          <section id="reviews" aria-label="Reviews" className="mt-12 scroll-mt-6 sm:mt-14">
            {firstPage === null ? (
              <p className="text-center text-base text-[var(--paper-muted)]">
                Reviews could not be shown just now. Please come back a little later.
              </p>
            ) : reviews.length === 0 ? (
              <p className="text-center text-base text-[var(--paper-muted)]">
                No reviews yet. Be the first to write one.
              </p>
            ) : (
              <ReviewList initial={reviews} hasMore={hasMore} />
            )}
          </section>

          {/* Under the list too, for a reader who has scrolled through it. */}
          <div className="mt-12 flex justify-center sm:mt-14">
            <ChooseDesignLink className={PRIMARY_BUTTON} />
          </div>

          <div aria-hidden="true" className="mt-16 flex items-center sm:mt-20">
            <span className="h-px flex-1 bg-[var(--paper-gold)]/45" />
            <span className="mx-3 h-2 w-2 rotate-45 border border-[var(--paper-gold)]" />
            <span className="h-px flex-1 bg-[var(--paper-gold)]/45" />
          </div>

          <section
            id="write"
            aria-labelledby="write-heading"
            className="mx-auto mt-16 max-w-[34rem] scroll-mt-6 sm:mt-20"
          >
            <h2
              id="write-heading"
              className="font-[family-name:var(--paper-display)] text-[1.75rem] leading-[1.2] font-semibold tracking-[-0.01em] text-[var(--paper-ink)] sm:text-[2rem]"
            >
              Write a review
            </h2>
            <p className="mt-3 text-base leading-[1.6] text-[var(--paper-muted)]">
              Tell other families how your invitation went. Your name, your
              stars and your review are shown on Lifafa for anyone to read.
            </p>
            <ReviewForm />
          </section>
        </div>
      </main>

      <LegalFooter />
    </PaperTheme>
  );
}
