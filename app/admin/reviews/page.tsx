import Link from "next/link";
import type { ReactElement } from "react";
import { PageHeading } from "@/components/admin/AdminShell";
import { EmptyState, ErrorNotice } from "@/components/admin/Feedback";
import ReviewAdminList from "@/components/admin/ReviewAdminList";
import { requireAdminSession } from "@/lib/admin/auth";
import { formatCount, formatIst, formatIstDate } from "@/lib/admin/format";
import {
  ADMIN_REVIEWS_PAGE_SIZE,
  getAdminReviewPage,
  parseReviewsPage,
  reviewsHref,
} from "@/lib/admin/reviews";
import { istDayKey } from "@/lib/cardFormat";

/**
 * Every review, written on /reviews or added here (received on WhatsApp, in
 * person or on a phone call), hidden ones included and marked, newest added
 * first, 50 a page. Each shows where it came from and has Pin / Unpin,
 * Hide / Show and Delete; one added here also has Edit.
 *
 * "Add a review" at the top: source, name, rating, review, the day it was
 * received and "Show source on website", live at once like any review.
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
  const today = istDayKey(new Date());

  return (
    <>
      <PageHeading
        title="Reviews"
        description="Written on /reviews, or added here from WhatsApp, in person or a phone call, and live at once. Pinned ones show first on the home page and /reviews. Times are IST."
      />

      <ReviewAdminList
        today={today}
        showAdded={page === 0}
        reviews={
          result.ok
            ? result.data.reviews.map((review) => ({
                id: review.id,
                name: review.name,
                rating: review.rating,
                body: review.body,
                isPinned: review.isPinned,
                isHidden: review.isHidden,
                createdAt: review.createdAt,
                fullDate: formatIst(review.createdAt),
                source: review.source,
                showSource: review.showSource,
                receivedOn: review.receivedOn,
                receivedLabel: review.receivedOn === null ? "" : formatIstDate(review.receivedOn),
                today,
              }))
            : []
        }
        footer={
          result.ok ? (
            <Pagination
              total={result.data.total}
              page={result.data.page}
              pageCount={result.data.pageCount}
              shown={result.data.reviews.length}
            />
          ) : null
        }
      >
        {!result.ok ? (
          <ErrorNotice message={result.error} />
        ) : (
          <EmptyState
            {...(result.data.outOfRange
              ? { title: "That page is past the end of the list.", hint: "Use Previous, or go back to the first page." }
              : {
                  title: "No reviews yet.",
                  hint: "Reviews appear here when someone writes one on /reviews, or when you add one you received.",
                })}
          />
        )}
      </ReviewAdminList>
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
