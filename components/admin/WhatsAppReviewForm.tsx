"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactElement } from "react";
import type { SavedWhatsAppReview, WhatsAppReviewActionResult } from "@/app/admin/reviews/actions";
import RatingPicker, { type RatingLook } from "@/components/reviews/RatingPicker";
import { REVIEW_BODY_MAX_CHARS, REVIEW_NAME_MAX, REVIEW_WORDS_MAX, countWords } from "@/lib/reviews/form";
import { REVIEW_EARLIEST_RECEIVED, readWhatsAppReview, type WhatsAppReviewField } from "@/lib/reviews/whatsapp";

/**
 * A review received on WhatsApp, as /admin/reviews adds or corrects it: name,
 * rating (the same RatingPicker as /reviews, with No stars), review and the
 * day it was received.
 *
 * The same rules as a review written on /reviews, checked here with the same
 * code the server runs again (readWhatsAppReview): up to 100 words with the
 * same live counter, no links, a rating chosen. The date may not be after
 * today in India or before 2026.
 *
 * Plain awaits, no useTransition, for the reason in ReviewAdminCard.
 */

export interface WhatsAppReviewValues {
  name: string;
  /** null until one is chosen; 0 is "No stars". */
  rating: number | null;
  body: string;
  /** YYYY-MM-DD. */
  receivedOn: string;
}

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900";
/* 16px on a phone so iOS does not zoom into the field; the admin's usual 14px from 640px. */
const INPUT = `block w-full rounded-md border border-zinc-300 bg-white px-3 text-base text-zinc-900 sm:text-sm aria-[invalid=true]:border-red-600 ${FOCUS}`;
const LABEL = "block text-sm font-medium text-zinc-900";
const ERROR = "mt-1.5 text-sm text-red-700";
const BUTTON = `inline-flex min-h-10 items-center justify-center rounded-md px-4 text-sm font-semibold transition-colors disabled:opacity-60 ${FOCUS}`;

/* The admin's zinc for RatingPicker, which is paper by default. */
const RATING_LOOK: RatingLook = {
  legend: "block text-sm font-medium text-zinc-900",
  focus: "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-zinc-900",
  pill: "border text-sm",
  pillOn: "border-zinc-900 bg-zinc-900 text-white",
  pillOff: "border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-100",
  chosen: "text-zinc-500",
  error: "text-red-700",
  stars: { filled: "text-amber-600", empty: "text-zinc-400" },
};

export default function WhatsAppReviewForm({
  initial,
  today,
  submitLabel,
  pendingLabel,
  save,
  onSaved,
  onCancel,
  focusOnOpen = true,
}: {
  initial: WhatsAppReviewValues;
  /** Today in India, YYYY-MM-DD, from the server: the latest date allowed. */
  today: string;
  submitLabel: string;
  pendingLabel: string;
  save: (values: WhatsAppReviewValues) => Promise<WhatsAppReviewActionResult>;
  onSaved: (review: SavedWhatsAppReview) => void;
  onCancel: () => void;
  focusOnOpen?: boolean;
}): ReactElement {
  const id = useId();
  const [values, setValues] = useState<WhatsAppReviewValues>(initial);
  const [fieldError, setFieldError] = useState<{ field: WhatsAppReviewField; message: string } | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusOnOpen) {
      nameRef.current?.focus();
    }
  }, [focusOnOpen]);

  const words = countWords(values.body);
  const overLimit = words > REVIEW_WORDS_MAX;

  function errorFor(field: WhatsAppReviewField): string | undefined {
    return fieldError?.field === field ? fieldError.message : undefined;
  }

  function change(field: WhatsAppReviewField, next: Partial<WhatsAppReviewValues>): void {
    setValues((current) => ({ ...current, ...next }));
    setFieldError((current) => (current?.field === field ? null : current));
  }

  function focusField(field: WhatsAppReviewField): void {
    if (field === "rating") {
      document
        .getElementById(`${id}-rating`)
        ?.querySelector<HTMLInputElement>("input:checked, input")
        ?.focus();
      return;
    }

    document.getElementById(`${id}-${field}`)?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();

    if (pending) {
      return;
    }

    setSendError(null);
    const check = readWhatsAppReview(values, today);

    if (!check.ok) {
      setFieldError({ field: check.field, message: check.error });
      focusField(check.field);
      return;
    }

    setFieldError(null);
    setPending(true);

    try {
      const result = await save(values);

      if (result.ok) {
        onSaved(result.review);
        return;
      }

      if (result.field !== undefined) {
        setFieldError({ field: result.field, message: result.error });
        focusField(result.field);
        return;
      }

      setSendError(result.error);
    } catch {
      setSendError("Could not reach the server. Please try again.");
    } finally {
      setPending(false);
    }
  }

  function describedBy(field: WhatsAppReviewField, extra?: string): string | undefined {
    const ids = [errorFor(field) !== undefined ? `${id}-${field}-error` : null, extra ?? null].filter(
      (part): part is string => part !== null,
    );
    return ids.length === 0 ? undefined : ids.join(" ");
  }

  const ratingError = errorFor("rating");

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-5">
      <div>
        <label htmlFor={`${id}-name`} className={LABEL}>
          Name
        </label>
        <input
          ref={nameRef}
          id={`${id}-name`}
          type="text"
          autoComplete="off"
          maxLength={REVIEW_NAME_MAX}
          required
          aria-invalid={errorFor("name") !== undefined}
          aria-describedby={describedBy("name")}
          value={values.name}
          onChange={(event) => change("name", { name: event.target.value })}
          className={`${INPUT} mt-1.5 min-h-11`}
        />
        {errorFor("name") !== undefined ? (
          <p id={`${id}-name-error`} className={ERROR}>
            {errorFor("name")}
          </p>
        ) : null}
      </div>

      <RatingPicker
        id={id}
        legend="Rating"
        look={RATING_LOOK}
        value={values.rating}
        onChange={(rating) => change("rating", { rating })}
        {...(ratingError !== undefined ? { error: ratingError } : {})}
      />

      <div>
        <label htmlFor={`${id}-body`} className={LABEL}>
          Review
        </label>
        <textarea
          id={`${id}-body`}
          rows={5}
          maxLength={REVIEW_BODY_MAX_CHARS}
          required
          aria-invalid={errorFor("body") !== undefined || overLimit}
          aria-describedby={describedBy("body", `${id}-count`)}
          value={values.body}
          onChange={(event) => change("body", { body: event.target.value })}
          className={`${INPUT} mt-1.5 resize-y py-2.5 leading-relaxed`}
        />
        <div className="mt-1.5 flex items-start justify-between gap-3">
          {errorFor("body") !== undefined ? (
            <p id={`${id}-body-error`} className="text-sm text-red-700">
              {errorFor("body")}
            </p>
          ) : (
            <span />
          )}
          <p
            id={`${id}-count`}
            className={`shrink-0 text-sm tabular-nums ${overLimit ? "font-semibold text-red-700" : "text-zinc-500"}`}
          >
            {`${words} / ${REVIEW_WORDS_MAX} words`}
          </p>
        </div>
      </div>

      <div>
        <label htmlFor={`${id}-receivedOn`} className={LABEL}>
          Date received
        </label>
        <input
          id={`${id}-receivedOn`}
          type="date"
          required
          min={REVIEW_EARLIEST_RECEIVED}
          max={today}
          aria-invalid={errorFor("receivedOn") !== undefined}
          aria-describedby={describedBy("receivedOn", `${id}-receivedOn-hint`)}
          value={values.receivedOn}
          onChange={(event) => change("receivedOn", { receivedOn: event.target.value })}
          className={`${INPUT} mt-1.5 min-h-11 sm:max-w-56`}
        />
        <p id={`${id}-receivedOn-hint`} className="mt-1 text-xs text-zinc-500">
          The card shows its month and year.
        </p>
        {errorFor("receivedOn") !== undefined ? (
          <p id={`${id}-receivedOn-error`} className={ERROR}>
            {errorFor("receivedOn")}
          </p>
        ) : null}
      </div>

      {sendError !== null ? (
        <p role="alert" className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">
          {sendError}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className={`${BUTTON} bg-zinc-900 text-white hover:bg-zinc-700`}>
          {pending ? pendingLabel : submitLabel}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={onCancel}
          className={`${BUTTON} border border-zinc-300 bg-white font-medium text-zinc-900 hover:bg-zinc-100`}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
