"use client";

import { useEffect, useRef, useState, type ReactElement } from "react";
import {
  deleteReviewAction,
  setReviewHiddenAction,
  setReviewPinnedAction,
  updateAdminReviewAction,
  type ReviewActionResult,
} from "@/app/admin/reviews/actions";
import AdminReviewForm from "@/components/admin/AdminReviewForm";
import { SOURCE_NAMES, isAdminSource, type ReviewSource } from "@/lib/reviews/sources";

/**
 * One review in /admin/reviews: its stars, name, where it came from
 * ("Website", or "Added by admin · WhatsApp" / "In person" / "Phone call",
 * with "Source not shown" when its card has no tag), date and full text,
 * whether it is pinned or hidden, and the buttons. "Added by admin" is only
 * ever said here, never on the website. Delete asks once more inline before
 * it goes. Dates are worked out on the server and passed in, so this file
 * never imports the service role module.
 *
 * EDIT ONLY ON ADMIN-ADDED REVIEWS. A review the admin added has Edit, for a
 * slip in typing it in: source, name, rating, review, the day received and
 * the switch, in the same form as Add. A review written on the website has no
 * Edit; it stays as its writer wrote it (the action refuses one too).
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
  /** The full date and time, IST: when it was posted or added. */
  fullDate: string;
  source: ReviewSource;
  /** Whether the public card says where it came from. */
  showSource: boolean;
  /** YYYY-MM-DD, the day received; for an admin-added review always set. */
  receivedOn: string | null;
  /** receivedOn written out, "02 Dec 2026". */
  receivedLabel: string;
  /** Today in India, YYYY-MM-DD: the latest received date the edit form allows. */
  today: string;
}

/** What Edit can change, shown from the card's own state once saved. */
interface Shown {
  source: ReviewSource;
  showSource: boolean;
  name: string;
  rating: number;
  body: string;
  receivedOn: string | null;
  receivedLabel: string;
}

function shownFrom(data: ReviewAdminCardData): Shown {
  return {
    source: data.source,
    showSource: data.showSource,
    name: data.name,
    rating: data.rating,
    body: data.body,
    receivedOn: data.receivedOn,
    receivedLabel: data.receivedLabel,
  };
}

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900";
const BUTTON = `inline-flex min-h-10 items-center justify-center rounded-md px-3 text-sm font-medium transition-colors disabled:opacity-50 ${FOCUS}`;
const BUTTON_SECONDARY = `${BUTTON} border border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-100`;
const BUTTON_DANGER = `${BUTTON} border border-red-300 bg-white text-red-700 hover:bg-red-50`;
const BUTTON_DANGER_SOLID = `${BUTTON} bg-red-700 text-white hover:bg-red-800`;
const BADGE = "shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium";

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
  const [shown, setShown] = useState<Shown>(() => shownFrom(data));
  const shownSource = shown.source;
  const addedByAdmin = isAdminSource(shownSource);
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  /* After Save or Cancel, focus goes back to Edit rather than to the top of the page. */
  const [refocus, setRefocus] = useState(false);
  const editRef = useRef<HTMLButtonElement>(null);
  const [pinned, setPinned] = useState(data.isPinned);
  const [hidden, setHidden] = useState(data.isHidden);
  const [deleted, setDeleted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  /* The server's page, when it arrives, is the truth. */
  useEffect(() => setPinned(data.isPinned), [data.isPinned]);
  useEffect(() => setHidden(data.isHidden), [data.isHidden]);
  useEffect(
    () => setShown(shownFrom(data)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the fields, not the object, which is new on every render
    [data.source, data.showSource, data.name, data.rating, data.body, data.receivedOn, data.receivedLabel],
  );

  useEffect(() => {
    if (refocus && !editing) {
      editRef.current?.focus();
      setRefocus(false);
    }
  }, [refocus, editing]);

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
        <span className="min-w-0 font-semibold break-words">{shown.name}</span>
        <Stars rating={shown.rating} />
        {addedByAdmin ? (
          <span className={`${BADGE} border-green-200 bg-green-50 text-green-800`}>
            {`Added by admin · ${SOURCE_NAMES[shownSource]}`}
          </span>
        ) : (
          <span className={`${BADGE} border-zinc-200 bg-zinc-50 text-zinc-600`}>Website</span>
        )}
        {addedByAdmin && !shown.showSource ? (
          <span className={`${BADGE} border-amber-200 bg-amber-50 text-amber-800`}>Source not shown</span>
        ) : null}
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

      {addedByAdmin ? (
        <p className="mt-1 text-xs text-zinc-500">
          {`Received ${shown.receivedLabel.length > 0 ? shown.receivedLabel : "on an unknown day"}`}
        </p>
      ) : null}

      {editing && addedByAdmin ? (
        <div className="mt-3 border-t border-zinc-200 pt-3">
          <AdminReviewForm
            initial={{
              source: shownSource,
              name: shown.name,
              rating: shown.rating,
              body: shown.body,
              receivedOn: shown.receivedOn ?? data.today,
              showSource: shown.showSource,
            }}
            today={data.today}
            submitLabel="Save changes"
            pendingLabel="Saving..."
            save={(values) => updateAdminReviewAction(data.id, values)}
            onSaved={(review) => {
              setShown({
                source: review.source,
                showSource: review.showSource,
                name: review.name,
                rating: review.rating,
                body: review.body,
                receivedOn: review.receivedOn,
                receivedLabel: review.receivedLabel,
              });
              setEditing(false);
              setSaved(true);
              setRefocus(true);
            }}
            onCancel={() => {
              setEditing(false);
              setRefocus(true);
            }}
          />
        </div>
      ) : (
        <>
          <p
            className={`mt-2 text-sm leading-relaxed break-words whitespace-pre-line ${
              hidden ? "text-zinc-500" : "text-zinc-900"
            }`}
          >
            {shown.body}
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            {addedByAdmin ? (
              <button
                ref={editRef}
                type="button"
                disabled={pending}
                onClick={() => {
                  setError(null);
                  setConfirming(false);
                  setSaved(false);
                  setEditing(true);
                }}
                className={BUTTON_SECONDARY}
              >
                Edit
              </button>
            ) : null}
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
        </>
      )}

      {saved && !editing ? (
        <p role="status" className="mt-3 text-sm text-green-700">
          Saved. The home page and /reviews show the change.
        </p>
      ) : null}

      {error !== null ? (
        <p role="alert" className="mt-3 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      ) : null}
    </li>
  );
}
