"use client";

import { useId, useRef, useState, type FormEvent, type ReactElement } from "react";
import { StarIcon } from "@/components/reviews/ReviewStars";
import { PRIMARY_BUTTON, TEXT_LINK } from "@/components/landing/styles";
import { clarityEvent } from "@/lib/clarity";
import { postReview } from "@/lib/reviews/actions";
import {
  REVIEW_BODY_MAX_CHARS,
  REVIEW_NAME_MAX,
  REVIEW_RATING_MAX,
  REVIEW_WORDS_MAX,
  countWords,
  findLink,
  linkError,
  type ReviewField,
} from "@/lib/reviews/form";

/**
 * The form on /reviews (#write): Your name, Your rating, Your review.
 *
 * The rating is a group of native radio buttons drawn as five stars and a
 * "No stars" pill, so arrow keys move through it and a screen reader hears
 * "3 stars, radio button, 3 of 6". One choice is required.
 *
 * The review counts its words as they are typed ("23 / 100 words"), the same
 * count the server makes (lib/reviews/form.ts). Over 100 the counter turns red
 * and Post review says why. Links are refused here and again on the server.
 *
 * The fields are masked from Clarity's recordings: a visitor types their own
 * name. review_submit is sent once a review is live.
 */

const FIELD =
  "mt-1.5 block w-full rounded-xl border border-[var(--paper-field)] bg-[var(--paper-washi)] px-3.5 text-base text-[var(--paper-ink)] placeholder:text-[var(--paper-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--paper-emerald)] aria-[invalid=true]:border-[var(--paper-no)]";
const LABEL = "block text-sm font-semibold text-[var(--paper-ink)]";
const FIELD_ERROR = "mt-1.5 text-sm font-medium text-[var(--paper-no)]";
const FOCUS_RING =
  "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--paper-emerald)]";

const SEND_FAILED = "We couldn't post your review just now. Please try again in a moment.";

const STARS = Array.from({ length: REVIEW_RATING_MAX }, (_, index) => index + 1);

interface FormValues {
  name: string;
  /** null until one is chosen; 0 is "No stars". */
  rating: number | null;
  body: string;
}

type FieldErrors = Partial<Record<ReviewField, string>>;

function checkForm(values: FormValues): FieldErrors {
  const errors: FieldErrors = {};
  const name = values.name.replace(/\s+/g, " ").trim();
  const body = values.body.trim();

  if (name.length === 0) {
    errors.name = "Please enter your name.";
  } else {
    const link = findLink(name);

    if (link !== null) {
      errors.name = linkError(link);
    }
  }

  if (values.rating === null) {
    errors.rating = "Please choose a rating, or No stars.";
  }

  if (body.length === 0) {
    errors.body = "Please write your review.";
  } else if (countWords(body) > REVIEW_WORDS_MAX) {
    errors.body = `Please keep your review to ${REVIEW_WORDS_MAX} words.`;
  } else {
    const link = findLink(body);

    if (link !== null) {
      errors.body = linkError(link);
    }
  }

  return errors;
}

function chosenText(rating: number | null): string {
  if (rating === null) {
    return "Tap a star, or choose No stars.";
  }

  if (rating === 0) {
    return "No stars";
  }

  return rating === 1 ? "1 star out of 5" : `${rating} stars out of 5`;
}

export default function ReviewForm(): ReactElement {
  const fieldId = useId();
  const honeypotRef = useRef<HTMLInputElement>(null);
  const [values, setValues] = useState<FormValues>({ name: "", rating: null, body: "" });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [posted, setPosted] = useState(false);

  const words = countWords(values.body);
  const overLimit = words > REVIEW_WORDS_MAX;

  /* A field's error goes as soon as that field is changed; Post review checks everything again. */
  function change(field: ReviewField, next: Partial<FormValues>): void {
    setValues((current) => ({ ...current, ...next }));
    setErrors((current) => {
      if (current[field] === undefined) {
        return current;
      }

      const rest = { ...current };
      delete rest[field];
      return rest;
    });
  }

  function focusField(field: ReviewField): void {
    if (field === "rating") {
      const group = document.getElementById(`${fieldId}-rating`);
      group?.querySelector<HTMLInputElement>("input:checked, input")?.focus();
      return;
    }

    document.getElementById(`${fieldId}-${field}`)?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();

    if (sending) {
      return;
    }

    const found = checkForm(values);
    setErrors(found);
    setSendError(null);

    const firstBad = (["name", "rating", "body"] as const).find((field) => found[field] !== undefined);

    if (firstBad !== undefined) {
      focusField(firstBad);
      return;
    }

    setSending(true);

    try {
      const result = await postReview({
        name: values.name,
        rating: values.rating,
        body: values.body,
        website: honeypotRef.current?.value ?? "",
      });

      if (result.ok) {
        clarityEvent("review_submit");
        setValues({ name: "", rating: null, body: "" });
        setPosted(true);
        return;
      }

      if (result.field !== undefined) {
        setErrors({ [result.field]: result.error });
        focusField(result.field);
        return;
      }

      setSendError(result.error);
    } catch {
      setSendError(SEND_FAILED);
    } finally {
      setSending(false);
    }
  }

  function described(field: ReviewField, extra?: string): string | undefined {
    const ids = [errors[field] !== undefined ? `${fieldId}-${field}-error` : null, extra ?? null].filter(
      (id): id is string => id !== null,
    );
    return ids.length === 0 ? undefined : ids.join(" ");
  }

  if (posted) {
    return (
      <div
        role="status"
        className="mt-6 rounded-3xl border border-[var(--paper-hairline)] bg-[var(--paper-card)] px-6 py-7 text-center"
      >
        <p className="font-[family-name:var(--paper-display)] text-xl leading-snug font-semibold text-balance text-[var(--paper-ink)]">
          Thank you. Your review is now live.
        </p>
        <a href="#reviews" className={`mt-3 ${TEXT_LINK}`}>
          See the reviews
        </a>
      </div>
    );
  }

  return (
    <form
      noValidate
      data-clarity-mask="true"
      onSubmit={(event) => void submit(event)}
      className="mt-6 flex flex-col gap-6"
    >
      <div>
        <label htmlFor={`${fieldId}-name`} className={LABEL}>
          Your name
        </label>
        <input
          id={`${fieldId}-name`}
          type="text"
          autoComplete="name"
          maxLength={REVIEW_NAME_MAX}
          required
          aria-invalid={errors.name !== undefined}
          aria-describedby={described("name")}
          value={values.name}
          onChange={(event) => change("name", { name: event.target.value })}
          className={`${FIELD} min-h-12`}
        />
        {errors.name !== undefined ? (
          <p id={`${fieldId}-name-error`} className={FIELD_ERROR}>
            {errors.name}
          </p>
        ) : null}
      </div>

      <fieldset aria-describedby={described("rating", `${fieldId}-rating-chosen`)}>
        <legend className={LABEL}>Your rating</legend>
        <div id={`${fieldId}-rating`} className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-2">
          <div className="-ml-1.5 flex">
            {STARS.map((star) => (
              <label
                key={star}
                className={`relative inline-flex h-12 w-11 cursor-pointer items-center justify-center rounded-lg ${FOCUS_RING}`}
              >
                <input
                  type="radio"
                  name={`${fieldId}-rating`}
                  value={star}
                  required
                  checked={values.rating === star}
                  aria-invalid={errors.rating !== undefined}
                  onChange={() => change("rating", { rating: star })}
                  className="sr-only"
                />
                <StarIcon
                  filled={values.rating !== null && star <= values.rating}
                  className="h-8 w-8"
                />
                <span className="sr-only">{star === 1 ? "1 star" : `${star} stars`}</span>
              </label>
            ))}
          </div>
          <label
            className={`inline-flex min-h-11 cursor-pointer items-center rounded-full border-[1.5px] px-4 text-[15px] font-semibold transition-colors duration-150 ${FOCUS_RING} ${
              values.rating === 0
                ? "border-[var(--paper-emerald)] bg-[var(--paper-emerald)] text-[var(--paper-washi)]"
                : "border-[var(--paper-field)] bg-[var(--paper-washi)] text-[var(--paper-ink)] hover:border-[var(--paper-emerald)]"
            }`}
          >
            <input
              type="radio"
              name={`${fieldId}-rating`}
              value={0}
              required
              checked={values.rating === 0}
              aria-invalid={errors.rating !== undefined}
              onChange={() => change("rating", { rating: 0 })}
              className="sr-only"
            />
            No stars
          </label>
        </div>
        <p id={`${fieldId}-rating-chosen`} className="mt-1 text-sm text-[var(--paper-muted)]">
          {chosenText(values.rating)}
        </p>
        {errors.rating !== undefined ? (
          <p id={`${fieldId}-rating-error`} className={FIELD_ERROR}>
            {errors.rating}
          </p>
        ) : null}
      </fieldset>

      <div>
        <label htmlFor={`${fieldId}-body`} className={LABEL}>
          Your review
        </label>
        <textarea
          id={`${fieldId}-body`}
          rows={6}
          maxLength={REVIEW_BODY_MAX_CHARS}
          required
          aria-invalid={errors.body !== undefined || overLimit}
          aria-describedby={described("body", `${fieldId}-count`)}
          value={values.body}
          onChange={(event) => change("body", { body: event.target.value })}
          className={`${FIELD} resize-y py-3 leading-relaxed`}
        />
        <div className="mt-1.5 flex items-start justify-between gap-3">
          {errors.body !== undefined ? (
            <p id={`${fieldId}-body-error`} className="text-sm font-medium text-[var(--paper-no)]">
              {errors.body}
            </p>
          ) : (
            <span />
          )}
          <p
            id={`${fieldId}-count`}
            className={`shrink-0 text-sm tabular-nums ${
              overLimit ? "font-semibold text-[var(--paper-no)]" : "text-[var(--paper-muted)]"
            }`}
          >
            {`${words} / ${REVIEW_WORDS_MAX} words`}
          </p>
        </div>
      </div>

      {/* The honeypot: off screen and out of the tab order. People never fill it; bots do. */}
      <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
        <label htmlFor={`${fieldId}-website`}>Website</label>
        <input
          ref={honeypotRef}
          id={`${fieldId}-website`}
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          defaultValue=""
        />
      </div>

      {sendError !== null ? (
        <p role="alert" className="text-sm leading-relaxed font-medium text-[var(--paper-no)]">
          {sendError}
        </p>
      ) : null}

      <button type="submit" disabled={sending} className={`${PRIMARY_BUTTON} self-stretch sm:self-start disabled:opacity-80`}>
        {sending ? "Posting..." : "Post review"}
      </button>
    </form>
  );
}
