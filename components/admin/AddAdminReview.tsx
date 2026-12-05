"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactElement } from "react";
import { addAdminReviewAction } from "@/app/admin/reviews/actions";
import AdminReviewForm from "@/components/admin/AdminReviewForm";
import type { ReviewAdminCardData } from "@/components/admin/ReviewAdminCard";

/**
 * "Add a review" at the top of /admin/reviews, for one received on WhatsApp,
 * in person or on a phone call: a button that opens the form
 * (AdminReviewForm), so the list stays near the top on a phone. WhatsApp is
 * chosen to start with, and "Show source on website" is on.
 *
 * Saved with its source, no ip_hash and no daily limit, and live at once on
 * the home page and /reviews, with a tag saying where it came from unless the
 * switch is off. It then appears at the top of the list below (onAdded,
 * ReviewAdminList), where it can be pinned like any other.
 *
 * router.refresh() after the save as well, though the action revalidates this
 * page, so the counts under the list catch up: on this Next.js version the
 * page the action sends back was often not shown at all.
 */

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900";

export default function AddAdminReview({
  today,
  onAdded,
}: {
  today: string;
  /** The new review as a card, for the list to show at once. */
  onAdded: (card: ReviewAdminCardData) => void;
}): ReactElement {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState<string | null>(null);
  /* After Add or Cancel, focus goes back to the button that opened the form. */
  const [refocus, setRefocus] = useState(false);
  const openRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (refocus && !open) {
      openRef.current?.focus();
      setRefocus(false);
    }
  }, [refocus, open]);

  function close(): void {
    setOpen(false);
    setRefocus(true);
  }

  return (
    <div className="mt-4">
      {open ? (
        <section aria-labelledby="add-review-heading" className="rounded-lg border border-zinc-200 bg-white p-4">
          <h2 id="add-review-heading" className="text-sm font-semibold">
            Add a review
          </h2>
          <p className="mt-1 mb-4 text-xs leading-relaxed text-zinc-500">
            One you received on WhatsApp, in person or on a call. Live at once on the home page and /reviews.
            Same rules as the website: up to 100 words, no links.
          </p>
          <AdminReviewForm
            initial={{ source: "whatsapp", name: "", rating: null, body: "", receivedOn: today, showSource: true }}
            today={today}
            submitLabel="Add review"
            pendingLabel="Adding..."
            save={async (values) => {
              const result = await addAdminReviewAction(values);

              if (result.ok && result.added !== undefined) {
                const { id, createdAt, fullDate } = result.added;
                onAdded({
                  id,
                  name: result.review.name,
                  rating: result.review.rating,
                  body: result.review.body,
                  isPinned: false,
                  isHidden: false,
                  createdAt,
                  fullDate,
                  source: result.review.source,
                  showSource: result.review.showSource,
                  receivedOn: result.review.receivedOn,
                  receivedLabel: result.review.receivedLabel,
                  today,
                });
              }

              return result;
            }}
            onSaved={(review) => {
              setAdded(review.name);
              close();
              router.refresh();
            }}
            onCancel={close}
          />
        </section>
      ) : (
        <button
          ref={openRef}
          type="button"
          onClick={() => {
            setAdded(null);
            setOpen(true);
          }}
          className={`inline-flex min-h-10 items-center justify-center rounded-md bg-zinc-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-zinc-700 ${FOCUS}`}
        >
          Add a review
        </button>
      )}
      {/* Always on the page, so the line is read out when it fills in. */}
      <p role="status" className={added !== null ? "mt-2 text-sm text-green-700" : "sr-only"}>
        {added !== null ? `Added ${added}'s review. It is live now.` : ""}
      </p>
    </div>
  );
}
