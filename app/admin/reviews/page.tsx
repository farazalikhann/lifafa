import Link from "next/link";
import type { ReactElement } from "react";
import { PageHeading } from "@/components/admin/AdminShell";
import { EmptyState, ErrorNotice } from "@/components/admin/Feedback";
import ReviewAdminCard from "@/components/admin/ReviewAdminCard";
import { requireAdminSession } from "@/lib/admin/auth";
import { formatCount, formatIst } from "@/lib/admin/format";
import {
  ADMIN_REVIEWS_PAGE_SIZE,
  getAdminReviewPage,
  parseReviewsPage,
  reviewsHref,
} from "@/lib/admin/reviews";

/**
 * Reviews written on /reviews: every one, hidden ones included and marked,
 * newest first, 50 a page. Each has Pin / Unpin, Hide / Show and Delete.
 *
 * A review is live the moment it is posted, so this is where one is taken
 * down. Pinned reviews come first on the home page and /reviews, the most
 * recently pinned first. Built for a phone first: one column of cards.
 */
export const dynamic = "force-dynamic";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900";

export default async function AdminReviewsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<ReactElement> {
  await requireAdminSession();

  const page = parseReviewsPage(await searchParams);
  const result = await getAdminReviewPage(page);

  return (
    <>
      <PageHeading
        title="Reviews"
        description="Written on /reviews and live at once. Pinned ones show first on the home page and /reviews. Times are IST."
      />

      {!result.ok ? (
        <div className="mt-4">
          <ErrorNotice message={result.error} />
        </div>
      ) : result.data.reviews.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            {...(result.data.outOfRange
              ? { title: "That page is past the end of the list.", hint: "Use Previous, or go back to the first page." }
              : { title: "No reviews yet.", hint: "Reviews appear here when someone writes one on /reviews." })}
          />
        </div>
      ) : (
        <>
          <ul className="mt-4 flex flex-col gap-2">
            {result.data.reviews.map((review) => (
              <ReviewAdminCard
                key={review.id}
                data={{
                  id: review.id,
                  name: review.name,
                  rating: review.rating,
                  body: review.body,
                  isPinned: review.isPinned,
                  isHidden: review.isHidden,
                  createdAt: review.createdAt,
                  fullDate: formatIst(review.createdAt),
                }}
              />
            ))}
          </ul>
          <Pagination
            total={result.data.total}
            page={result.data.page}
            pageCount={result.data.pageCount}
            shown={result.data.reviews.length}
          />
        </>
      )}
    </>
  );
}

function Pagination({
  total,
  page,
  pageCount,
  shown,
}: {
  total: number;
  page: number;
  pageCount: number;
  shown: number;
}): ReactElement {
  const first = page * ADMIN_REVIEWS_PAGE_SIZE + 1;
  const last = page * ADMIN_REVIEWS_PAGE_SIZE + shown;

  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs text-zinc-500">
        {`Showing ${formatCount(first)}–${formatCount(last)} of ${formatCount(total)}`}
        {pageCount > 1 ? ` · page ${page + 1} of ${formatCount(pageCount)}` : ""}
      </p>
      {pageCount > 1 ? (
        <div className="flex items-center gap-2">
          <PageLink href={reviewsHref(page - 1)} enabled={page > 0} label="Previous" />
          <PageLink href={reviewsHref(page + 1)} enabled={page + 1 < pageCount} label="Next" />
        </div>
      ) : null}
    </div>
  );
}

function PageLink({ href, enabled, label }: { href: string; enabled: boolean; label: string }): ReactElement {
  if (!enabled) {
    return (
      <span aria-hidden="true" className="inline-flex min-h-10 items-center rounded-md border border-zinc-200 px-3 text-sm text-zinc-300">
        {label}
      </span>
    );
  }

  return (
    <Link
      href={href}
      className={`inline-flex min-h-10 items-center rounded-md border border-zinc-300 bg-white px-3 text-sm font-medium transition-colors hover:bg-zinc-100 ${FOCUS}`}
    >
      {label}
    </Link>
  );
}
