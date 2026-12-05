"use client";

import { useEffect, useState, type ReactElement } from "react";
import {
  deleteReviewAction,
  setReviewHiddenAction,
  setReviewPinnedAction,
  type ReviewActionResult,
} from "@/app/admin/reviews/actions";

/**
 * One review in /admin/reviews: its stars, name, date and full text, whether
 * it is pinned or hidden, and the three buttons. Delete asks once more inline
 * before it goes. The date is worked out on the server and passed in, so this
 * file never imports the service role module.
 *
 * NOT IN A TRANSITION. Each button awaits its action and the card shows what
 * the server confirmed (pinned, hidden, gone) from its own state. Inside
 * useTransition, as the Help inbox does it, about one click in three left the
 * transition pending for good on this Next.js version: the action had worked,
 * but the card kept its old state and its buttons stayed disabled. The page
 * the action renders again still replaces this state whenever it arrives.
 */

export interface ReviewAdminCardData {
  id: string;
  name: string;
  rating: number;
  body: string;
  isPinned: boolean;
  isHidden: boolean;
  /** ISO, for the <time> element. */
  createdAt: string;
  /** The full date and time, IST. */
  fullDate: string;
}

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900";
const BUTTON = `inline-flex min-h-10 items-center justify-center rounded-md px-3 text-sm font-medium transition-colors disabled:opacity-50 ${FOCUS}`;
const BUTTON_SECONDARY = `${BUTTON} border border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-100`;
const BUTTON_DANGER = `${BUTTON} border border-red-300 bg-white text-red-700 hover:bg-red-50`;
const BUTTON_DANGER_SOLID = `${BUTTON} bg-red-700 text-white hover:bg-red-800`;

function Stars({ rating }: { rating: number }): ReactElement {
  return (
    <span
      role="img"
      aria-label={rating === 0 ? "No stars" : `${rating} out of 5`}
      className="shrink-0 text-sm tracking-tight whitespace-nowrap"
    >
      <span aria-hidden="true" className="text-amber-600">
        {"★".repeat(rating)}
      </span>
      <span aria-hidden="true" className="text-zinc-300">
        {"★".repeat(5 - rating)}
      </span>
    </span>
  );
}

export default function ReviewAdminCard({ data }: { data: ReviewAdminCardData }): ReactElement | null {
  const [pinned, setPinned] = useState(data.isPinned);
  const [hidden, setHidden] = useState(data.isHidden);
  const [deleted, setDeleted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  /* The server's page, when it arrives, is the truth. */
  useEffect(() => setPinned(data.isPinned), [data.isPinned]);
  useEffect(() => setHidden(data.isHidden), [data.isHidden]);

  async function run(action: () => Promise<ReviewActionResult>, onDone: () => void): Promise<void> {
    if (pending) {
      return;
    }

    setPending(true);
    setError(null);

    try {
      const result = await action();

      if (result.ok) {
        onDone();
      } else {
        setError(result.error);
      }
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setPending(false);
    }
  }

  if (deleted) {
    return null;
  }

  return (
    <li
      className={`rounded-lg border p-3 sm:p-4 ${
        hidden ? "border-dashed border-zinc-300 bg-zinc-100" : "border-zinc-200 bg-white"
      }`}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="min-w-0 font-semibold break-words">{data.name}</span>
        <Stars rating={data.rating} />
        {pinned ? (
          <span className="shrink-0 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
            Pinned
          </span>
        ) : null}
        {hidden ? (
          <span className="shrink-0 rounded-full border border-zinc-300 bg-white px-2 py-0.5 text-xs font-medium text-zinc-700">
            Hidden
          </span>
        ) : null}
        <time dateTime={data.createdAt} className="ml-auto shrink-0 text-xs whitespace-nowrap text-zinc-500">
          {data.fullDate}
        </time>
      </div>

      <p
        className={`mt-2 text-sm leading-relaxed break-words whitespace-pre-line ${
          hidden ? "text-zinc-500" : "text-zinc-900"
        }`}
      >
        {data.body}
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => void run(() => setReviewPinnedAction(data.id, !pinned), () => setPinned(!pinned))}
          className={BUTTON_SECONDARY}
        >
          {pinned ? "Unpin" : "Pin"}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => void run(() => setReviewHiddenAction(data.id, !hidden), () => setHidden(!hidden))}
          className={BUTTON_SECONDARY}
        >
          {hidden ? "Show" : "Hide"}
        </button>
        {confirming ? (
          <>
            <button
              type="button"
              disabled={pending}
              onClick={() => void run(() => deleteReviewAction(data.id), () => setDeleted(true))}
              className={BUTTON_DANGER_SOLID}
            >
              Delete for good
            </button>
            <button type="button" disabled={pending} onClick={() => setConfirming(false)} className={BUTTON_SECONDARY}>
              Cancel
            </button>
          </>
        ) : (
          <button type="button" disabled={pending} onClick={() => setConfirming(true)} className={BUTTON_DANGER}>
            Delete
          </button>
        )}
      </div>

      {error !== null ? (
        <p role="alert" className="mt-3 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      ) : null}
    </li>
  );
}
