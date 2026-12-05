"use client";

import { useState, type ReactElement, type ReactNode } from "react";
import AddWhatsAppReview from "@/components/admin/AddWhatsAppReview";
import ReviewAdminCard, { type ReviewAdminCardData } from "@/components/admin/ReviewAdminCard";

/**
 * /admin/reviews' "Add a WhatsApp review" and the list under it.
 *
 * A review added here goes to the top of the list at once, from what the
 * action sent back, without waiting for the page to be rendered again. The
 * action revalidates the page and AddWhatsAppReview also calls
 * router.refresh(), but on this Next.js version the new page was sometimes
 * never shown (both responses carried it; React never committed it), and the
 * list kept its old rows until a reload. When the page does arrive with the
 * review in it, the copy kept here is dropped, matched by id.
 *
 * Only on the first page, where the newest belong. `children` is shown in
 * place of the list when there is nothing to list (no reviews yet, or the
 * list could not be loaded); `footer` under the list (the page links).
 */
export default function ReviewAdminList({
  today,
  reviews,
  showAdded,
  footer,
  children,
}: {
  today: string;
  reviews: ReviewAdminCardData[];
  showAdded: boolean;
  footer?: ReactNode;
  children?: ReactNode;
}): ReactElement {
  const [added, setAdded] = useState<ReviewAdminCardData[]>([]);
  const onPage = new Set(reviews.map((review) => review.id));
  const shown = [...(showAdded ? added.filter((review) => !onPage.has(review.id)) : []), ...reviews];

  return (
    <>
      <AddWhatsAppReview today={today} onAdded={(card) => setAdded((current) => [card, ...current])} />
      {shown.length === 0 ? (
        <div className="mt-4">{children}</div>
      ) : (
        <>
          <ul className="mt-4 flex flex-col gap-2">
            {shown.map((review) => (
              <ReviewAdminCard key={review.id} data={review} />
            ))}
          </ul>
          {footer}
        </>
      )}
    </>
  );
}
