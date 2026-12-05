import type { ReactElement } from "react";
import { StarIcon, type StarColours } from "@/components/reviews/ReviewStars";
import { REVIEW_RATING_MAX } from "@/lib/reviews/form";
import { ratingLabel } from "@/lib/reviews/public";

/**
 * The rating: five stars and a "No stars" pill, one choice required. Used by
 * the form on /reviews and by the admin's WhatsApp review form, so both ask
 * for a rating the same way.
 *
 * A group of native radio buttons under the drawn stars, so arrow keys move
 * through it and a screen reader hears "3 stars, radio button, 3 of 6". Each
 * star is a 44x48 target. Under the stars, the choice in words; under that,
 * the error when there is one.
 *
 * Ids from `id`: `${id}-rating` (the row, for focusing the group),
 * `${id}-rating-chosen` and `${id}-rating-error`. Controlled: the form keeps
 * the value. No hooks, so the client form that renders it owns the state.
 *
 * Paper colours unless given a `look`: the admin's form passes its own zinc
 * one, kept in that file so it never ships to /reviews.
 */

const STARS = Array.from({ length: REVIEW_RATING_MAX }, (_, index) => index + 1);

export interface RatingLook {
  legend: string;
  focus: string;
  pill: string;
  pillOn: string;
  pillOff: string;
  chosen: string;
  error: string;
  /** Undefined: the paper colours. */
  stars?: StarColours;
}

const PAPER_LOOK: RatingLook = {
  legend: "block text-sm font-semibold text-[var(--paper-ink)]",
  focus:
    "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--paper-emerald)]",
  pill: "border-[1.5px] text-[15px]",
  pillOn: "border-[var(--paper-emerald)] bg-[var(--paper-emerald)] text-[var(--paper-washi)]",
  pillOff:
    "border-[var(--paper-field)] bg-[var(--paper-washi)] text-[var(--paper-ink)] hover:border-[var(--paper-emerald)]",
  chosen: "text-[var(--paper-muted)]",
  error: "font-medium text-[var(--paper-no)]",
};

function chosenText(rating: number | null): string {
  return rating === null ? "Tap a star, or choose No stars." : ratingLabel(rating);
}

export default function RatingPicker({
  id,
  legend,
  value,
  onChange,
  error,
  look = PAPER_LOOK,
}: {
  /** The form's own id (useId), the start of every id in here. */
  id: string;
  legend: string;
  /** null until one is chosen; 0 is "No stars". */
  value: number | null;
  onChange: (rating: number) => void;
  error?: string;
  look?: RatingLook;
}): ReactElement {
  const style = look;
  const invalid = error !== undefined;
  const describedBy = [invalid ? `${id}-rating-error` : null, `${id}-rating-chosen`]
    .filter((part): part is string => part !== null)
    .join(" ");

  return (
    <fieldset aria-describedby={describedBy}>
      <legend className={style.legend}>{legend}</legend>
      <div id={`${id}-rating`} className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="-ml-1.5 flex">
          {STARS.map((star) => (
            <label
              key={star}
              className={`relative inline-flex h-12 w-11 cursor-pointer items-center justify-center rounded-lg ${style.focus}`}
            >
              <input
                type="radio"
                name={`${id}-rating`}
                value={star}
                required
                checked={value === star}
                aria-invalid={invalid}
                onChange={() => onChange(star)}
                className="sr-only"
              />
              <StarIcon
                filled={value !== null && star <= value}
                className="h-8 w-8"
                {...(style.stars !== undefined ? { colours: style.stars } : {})}
              />
              <span className="sr-only">{star === 1 ? "1 star" : `${star} stars`}</span>
            </label>
          ))}
        </div>
        <label
          className={`inline-flex min-h-11 cursor-pointer items-center rounded-full px-4 font-semibold transition-colors duration-150 ${style.pill} ${style.focus} ${
            value === 0 ? style.pillOn : style.pillOff
          }`}
        >
          <input
            type="radio"
            name={`${id}-rating`}
            value={0}
            required
            checked={value === 0}
            aria-invalid={invalid}
            onChange={() => onChange(0)}
            className="sr-only"
          />
          No stars
        </label>
      </div>
      <p id={`${id}-rating-chosen`} className={`mt-1 text-sm ${style.chosen}`}>
        {chosenText(value)}
      </p>
      {invalid ? (
        <p id={`${id}-rating-error`} className={`mt-1.5 text-sm ${style.error}`}>
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
