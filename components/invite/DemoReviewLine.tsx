"use client";

import { useEffect, useState, type ReactElement } from "react";
import LineStars from "@/components/reviews/LineStars";
import type { ShortReview } from "@/lib/reviews/public";
import type { StripTone } from "@/lib/stripTone";

/** How long each review stays before the next fades in. */
const HOLD_MS = 5000;

/**
 * One pinned review in a live demo's bar (DemoCreateBar), over its buttons:
 * the stars (none for a 0), the words cut to about 60 characters on the
 * server (lib/reviews/quote.ts) and the writer's name. The name is always
 * shown; on a narrow phone the words give way first, ending in "…".
 *
 * With more than one, the next fades in every HOLD_MS, by opacity alone, but
 * only while `running` (the card is open and the bar is up) and the tab is
 * shown. Under reduced motion the first stays, with no fading.
 *
 * EVERY REVIEW IS DRAWN, ONE ON TOP OF ANOTHER in the same cell of a grid,
 * the others invisible: the line is the same height whichever is showing, and
 * the bar, whose height the page measured as it was read, never changes size.
 * Drawn by the server with the page; the browser fetches nothing for it.
 */
export default function DemoReviewLine({
  reviews,
  running,
  tone,
}: {
  reviews: ShortReview[];
  /** Whether the bar is up, past the card's cover. */
  running: boolean;
  /** The bar's colours, from the card; null keeps cream and marigold. */
  tone: StripTone | null;
}): ReactElement {
  const [index, setIndex] = useState(0);
  const count = reviews.length;

  useEffect(() => {
    if (!running || count < 2) {
      return;
    }

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer = 0;

    const stop = (): void => {
      window.clearInterval(timer);
      timer = 0;
    };

    const start = (): void => {
      stop();

      if (reduced.matches || document.visibilityState === "hidden") {
        return;
      }

      timer = window.setInterval(() => setIndex((current) => (current + 1) % count), HOLD_MS);
    };

    start();
    reduced.addEventListener("change", start);
    document.addEventListener("visibilitychange", start);

    return () => {
      stop();
      reduced.removeEventListener("change", start);
      document.removeEventListener("visibilitychange", start);
    };
  }, [running, count]);

  /* In the colour of the bar's main button, as the strip's highlight is; empty ones fainter and outlined. */
  const stars =
    tone !== null
      ? { filled: "", empty: "opacity-45" }
      : { filled: "text-[var(--lifafa-marigold)]", empty: "text-[var(--lifafa-marigold)] opacity-45" };

  return (
    <div className="grid min-w-0" data-demo-review="">
      {reviews.map((review, at) => {
        const showing = at === index;

        return (
          <p
            key={review.id}
            aria-hidden={showing ? undefined : true}
            className={`col-start-1 row-start-1 flex min-w-0 items-center justify-center gap-1.5 text-xs leading-tight text-[var(--lifafa-cream)] transition-opacity duration-700 ease-in-out motion-reduce:transition-none ${
              showing ? "opacity-100" : "opacity-0"
            }`}
            style={tone !== null ? { color: tone.text } : undefined}
          >
            {review.rating > 0 ? (
              <span className="flex shrink-0" style={tone !== null ? { color: tone.button } : undefined}>
                <LineStars rating={review.rating} colours={stars} />
              </span>
            ) : null}
            <span className="min-w-0 truncate">“{review.quote}”</span>
            {/* No dash before the name (DESIGN.md: no em dashes in copy): its weight sets it apart. */}
            <span className="max-w-[45%] shrink-0 truncate font-semibold">{review.name}</span>
          </p>
        );
      })}
    </div>
  );
}
