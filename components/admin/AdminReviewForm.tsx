"use client";

import { useEffect, useId, useState, type FormEvent, type ReactElement } from "react";
import type { AdminReviewActionResult, SavedAdminReview } from "@/app/admin/reviews/actions";
import RatingPicker, { type RatingLook } from "@/components/reviews/RatingPicker";
import { REVIEW_EARLIEST_RECEIVED, readAdminReview, type AdminReviewField } from "@/lib/reviews/adminReview";
import { REVIEW_BODY_MAX_CHARS, REVIEW_NAME_MAX, REVIEW_WORDS_MAX, countWords } from "@/lib/reviews/form";
import { ADMIN_SOURCES, SOURCE_NAMES, SOURCE_TAGS, type AdminSource } from "@/lib/reviews/sources";

/**
 * A review the admin received, as /admin/reviews adds or corrects it:
 * Source (WhatsApp, In person, Phone call), name, rating (the same
 * RatingPicker as /reviews, with No stars), review, the day it was received,
 * and "Show source on website", which says under it what the card will show.
 *
 * The same rules as a review written on /reviews, checked here with the same
 * code the server runs again (readAdminReview): up to 100 words with the same
 * live counter, no links, a rating chosen. The date may not be after today in
 * India or before 2026.
 *
 * Opens with focus on the chosen source, the first field (no keyboard pops
 * up on a phone). Plain awaits, no useTransition, for the reason in
 * ReviewAdminCard.
 */

export interface AdminReviewValues {
  source: AdminSource;
  name: string;
  /** null until one is chosen; 0 is "No stars". */
  rating: number | null;
  body: string;
  /** YYYY-MM-DD. */
  receivedOn: string;
  showSource: boolean;
}

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900";
const FOCUS_WITHIN =
  "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-zinc-900";
/* 16px on a phone so iOS does not zoom into the field; the admin's usual 14px from 640px. */
const INPUT = `block w-full rounded-md border border-zinc-300 bg-white px-3 text-base text-zinc-900 sm:text-sm aria-[invalid=true]:border-red-600 ${FOCUS}`;
const LABEL = "block text-sm font-medium text-zinc-900";
const ERROR = "mt-1.5 text-sm text-red-700";
const BUTTON = `inline-flex min-h-10 items-center justify-center rounded-md px-4 text-sm font-semibold transition-colors disabled:opacity-60 ${FOCUS}`;

/* The admin's zinc for RatingPicker, which is paper by default. */
const RATING_LOOK: RatingLook = {
  legend: LABEL,
  focus: FOCUS_WITHIN,
  pill: "border text-sm",
  pillOn: "border-zinc-900 bg-zinc-900 text-white",
  pillOff: "border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-100",
  chosen: "text-zinc-500",
  error: "text-red-700",
  stars: { filled: "text-amber-600", empty: "text-zinc-400" },
};

export default function AdminReviewForm({
  initial,
  today,
  submitLabel,
  pendingLabel,
  save,
  onSaved,
  onCancel,
}: {
  initial: AdminReviewValues;
  /** Today in India, YYYY-MM-DD, from the server: the latest date allowed. */
  today: string;
  submitLabel: string;
  pendingLabel: string;
  save: (values: AdminReviewValues) => Promise<AdminReviewActionResult>;
  onSaved: (review: SavedAdminReview) => void;
  onCancel: () => void;
}): ReactElement {
  const id = useId();
  const [values, setValues] = useState<AdminReviewValues>(initial);
  const [fieldError, setFieldError] = useState<{ field: AdminReviewField; message: string } | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    document.getElementById(`${id}-source`)?.querySelector<HTMLInputElement>("input:checked")?.focus();
  }, [id]);

  const words = countWords(values.body);
  const overLimit = words > REVIEW_WORDS_MAX;

  function errorFor(field: AdminReviewField): string | undefined {
    return fieldError?.field === field ? fieldError.message : undefined;
  }

  function change(field: AdminReviewField, next: Partial<AdminReviewValues>): void {
    setValues((current) => ({ ...current, ...next }));
    setFieldError((current) => (current?.field === field ? null : current));
  }

  function focusField(field: AdminReviewField): void {
    if (field === "rating" || field === "source") {
      /* The chosen one (a source refused before 0021), else the first. */
      const group = document.getElementById(`${id}-${field}`);
      (group?.querySelector<HTMLInputElement>("input:checked") ?? group?.querySelector<HTMLInputElement>("input"))?.focus();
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
    const check = readAdminReview(values, today);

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

  function describedBy(field: AdminReviewField, extra?: string): string | undefined {
    const ids = [errorFor(field) !== undefined ? `${id}-${field}-error` : null, extra ?? null].filter(
      (part): part is string => part !== null,
    );
    return ids.length === 0 ? undefined : ids.join(" ");
  }

  function errorLine(field: AdminReviewField): ReactElement | null {
    const message = errorFor(field);
    return message === undefined ? null : (
      <p id={`${id}-${field}-error`} className={ERROR}>
        {message}
      </p>
    );
  }

  const ratingError = errorFor("rating");

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-5">
      <fieldset aria-describedby={describedBy("source")}>
        <legend className={LABEL}>Source</legend>
        <div id={`${id}-source`} className="mt-1.5 flex flex-wrap gap-2">
          {ADMIN_SOURCES.map((source) => (
            <label
              key={source}
              className={`inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm font-semibold transition-colors ${FOCUS_WITHIN} ${
                values.source === source
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-100"
              }`}
            >
              <input
                type="radio"
                name={`${id}-source`}
                value={source}
                checked={values.source === source}
                aria-invalid={errorFor("source") !== undefined}
                onChange={() => change("source", { source })}
                className="sr-only"
              />
              {SOURCE_NAMES[source]}
            </label>
          ))}
        </div>
        {errorLine("source")}
      </fieldset>

      <div>
        <label htmlFor={`${id}-name`} className={LABEL}>
          Name
        </label>
        <input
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
        {errorLine("name")}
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
        {errorLine("receivedOn")}
      </div>

      <div>
        <label className={`flex cursor-pointer items-center justify-between gap-4 rounded-md ${FOCUS_WITHIN}`}>
          <span className={LABEL}>Show source on website</span>
          <span className="relative inline-flex h-7 w-12 shrink-0 items-center">
            <input
              id={`${id}-showSource`}
              type="checkbox"
              role="switch"
              checked={values.showSource}
              aria-invalid={errorFor("showSource") !== undefined}
              aria-describedby={describedBy("showSource", `${id}-showSource-hint`)}
              onChange={(event) => change("showSource", { showSource: event.target.checked })}
              className="peer sr-only"
            />
            <span
              aria-hidden="true"
              className="absolute inset-0 rounded-full bg-zinc-300 transition-colors peer-checked:bg-zinc-900"
            />
            <span
              aria-hidden="true"
              className="absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5 motion-reduce:transition-none"
            />
          </span>
        </label>
        <p id={`${id}-showSource-hint`} className="mt-1 text-xs text-zinc-500">
          {values.showSource
            ? `The card says “${SOURCE_TAGS[values.source]}”.`
            : "The card shows no tag."}
        </p>
        {errorLine("showSource")}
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
