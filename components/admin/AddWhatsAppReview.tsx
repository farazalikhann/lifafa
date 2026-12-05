"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactElement } from "react";
import { addWhatsAppReviewAction } from "@/app/admin/reviews/actions";
import type { ReviewAdminCardData } from "@/components/admin/ReviewAdminCard";
import WhatsAppReviewForm from "@/components/admin/WhatsAppReviewForm";

/**
 * "Add a WhatsApp review" at the top of /admin/reviews: a button that opens
 * the form (WhatsAppReviewForm), so the list stays near the top on a phone.
 *
 * Saved with source 'whatsapp', no ip_hash and no daily limit, and live at
 * once on the home page and /reviews with a "Shared on WhatsApp" tag. It
 * then appears at the top of the list below (onAdded, ReviewAdminList), where
 * it can be pinned like any other.
 *
 * router.refresh() after the save as well, though the action revalidates this
 * page, so the counts under the list catch up: on this Next.js version the
 * page the action sends back was often not shown at all.
 */

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900";

export default function AddWhatsAppReview({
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
        <section
          aria-labelledby="add-whatsapp-review-heading"
          className="rounded-lg border border-zinc-200 bg-white p-4"
        >
          <h2 id="add-whatsapp-review-heading" className="text-sm font-semibold">
            Add a WhatsApp review
          </h2>
          <p className="mt-1 mb-4 text-xs leading-relaxed text-zinc-500">
            Live at once on the home page and /reviews, tagged &ldquo;Shared on WhatsApp&rdquo;. Same rules
            as the website: up to 100 words, no links.
          </p>
          <WhatsAppReviewForm
            initial={{ name: "", rating: null, body: "", receivedOn: today }}
            today={today}
            submitLabel="Add review"
            pendingLabel="Adding..."
            save={async (values) => {
              const result = await addWhatsAppReviewAction(values);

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
                  source: "whatsapp",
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
          Add a WhatsApp review
        </button>
      )}
      {/* Always on the page, so the line is read out when it fills in. */}
      <p role="status" className={added !== null ? "mt-2 text-sm text-green-700" : "sr-only"}>
        {added !== null ? `Added ${added}'s review. It is live now.` : ""}
      </p>
    </div>
  );
}
