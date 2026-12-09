"use client";

import Link from "next/link";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
  type Ref,
} from "react";
import LineStars from "@/components/reviews/LineStars";
import { useAdParamsHref } from "@/hooks/useAdParamsHref";
import { clarityEvent } from "@/lib/clarity";
import type { ShortReview } from "@/lib/reviews/public";

/** How fast the line moves. */
const SPEED_PX_PER_S = 40;

/** The paper pages' stars, as on the review cards. */
const STAR_COLOURS = { filled: "text-[var(--paper-gold-ink)]", empty: "text-[var(--paper-field)]" };

/**
 * The ticker's reviews, handed from the server page (app/create/page.tsx) to
 * the wizard, which draws the gallery several components below it. Without a
 * provider (the editor's own gallery), none, and no ticker.
 */
const TickerContext = createContext<ShortReview[] | null>(null);

export function ReviewTickerProvider({
  value,
  children,
}: {
  value: ShortReview[] | null;
  children: ReactNode;
}): ReactElement {
  return <TickerContext.Provider value={value}>{children}</TickerContext.Provider>;
}

export function useTickerReviews(): ShortReview[] | null {
  return useContext(TickerContext);
}

/** The reviews once over, each followed by its dot, so the dot also stands between the last and the first. */
function Group({
  reviews,
  hidden,
  groupRef,
}: {
  reviews: ShortReview[];
  hidden: boolean;
  groupRef?: Ref<HTMLSpanElement>;
}): ReactElement {
  return (
    <span ref={groupRef} aria-hidden={hidden ? true : undefined} className="flex shrink-0 items-center">
      {reviews.map((review) => (
        <span key={review.id} className="flex shrink-0 items-center">
          <span className="flex items-center gap-1.5 px-3">
            <LineStars rating={review.rating} colours={STAR_COLOURS} />
            <span className="text-[var(--lifafa-cream)]">“{review.quote}”</span>
            {/* No dash before the name (DESIGN.md: no em dashes in copy): its weight and colour set it apart. */}
            <span className="font-semibold text-[var(--lifafa-muted)]">{review.name}</span>
            {/* A pause between two reviews for a screen reader, which reads the link as one line. */}
            <span className="sr-only">. </span>
          </span>
          <span aria-hidden="true" className="h-1 w-1 shrink-0 rounded-full bg-[var(--paper-gold)]" />
        </span>
      ))}
    </span>
  );
}

/**
 * The pinned reviews in one slim line under /create's progress bar, moving
 * sideways like a news ticker, for a visitor from an ad who has never heard
 * of Lifafa. Tapping it opens /reviews (Clarity's review_ticker_tap), with
 * the ad's tags (hooks/useAdParamsHref.ts), so /reviews' "Choose your
 * design" brings the visitor back to /create with them still on.
 *
 * Each review is its stars (none for a 0), its words cut to about 70
 * characters on the server (lib/reviews/quote.ts) and the writer's name,
 * with a small dot between reviews. Pinned and visible reviews only
 * (lib/reviews/pinned.ts); with none, or a failed read, the page draws no
 * ticker at all.
 *
 * DRAWN BY THE SERVER, STANDING STILL. The loading screen and the page draw
 * it (GalleryFirstScreen) as a still line from its start; the wizard draws
 * the same line `live`, in the same place, so nothing moves when it takes
 * over. Only the wizard's moves: it measures one round of the reviews once
 * the page's fonts are in, repeats them until a round is at least as wide as
 * the screen, and sets the speed (40px a second) for the CSS animation in
 * app/globals.css, which moves the track by transform alone. Starting from
 * where the still line stood, it never jumps back.
 *
 * STILL while a finger is on it, under a mouse, while it holds the keyboard's
 * focus, while it is off the screen or under the bar at the top, and while
 * the tab is hidden. Never moving under reduced motion.
 *
 * 36px tall, the width of the screen, a shade lighter than the page.
 */
export default function ReviewTicker({
  reviews,
  live = false,
}: {
  reviews: ShortReview[];
  /** Whether it moves: the wizard's, not the server's. */
  live?: boolean;
}): ReactElement {
  const barRef = useRef<HTMLAnchorElement>(null);
  const groupRef = useRef<HTMLSpanElement>(null);
  /* How many rounds of the reviews make half the track: enough to fill the screen. */
  const [rounds, setRounds] = useState(1);
  /* Seconds for half the track to pass; null while it stands still. */
  const [duration, setDuration] = useState<number | null>(null);
  const [touched, setTouched] = useState(false);
  const [offScreen, setOffScreen] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);

  useEffect(() => {
    const bar = barRef.current;
    const group = groupRef.current;

    if (!live || bar === null || group === null) {
      return;
    }

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let ready = false;
    let cancelled = false;
    let measuredWidth = -1;

    /* Read once at the start and when the screen's width changes: never while it moves. */
    const measure = (): void => {
      if (cancelled) {
        return;
      }

      if (reduced.matches) {
        setDuration(null);
        return;
      }

      const round = group.getBoundingClientRect().width;
      const screen = bar.getBoundingClientRect().width;

      if (round <= 0 || screen <= 0) {
        return;
      }

      measuredWidth = screen;
      const count = Math.max(1, Math.ceil(screen / round));
      setRounds(count);
      setDuration(Math.round(((count * round) / SPEED_PX_PER_S) * 1000) / 1000);
    };

    /* After the fonts, so the width (and so the speed) is the one the words keep. */
    const fonts = typeof document.fonts === "object" ? document.fonts.ready : Promise.resolve();
    fonts.then(
      () => {
        ready = true;
        measure();
      },
      () => {
        ready = true;
        measure();
      },
    );

    const resized =
      typeof ResizeObserver === "function"
        ? new ResizeObserver(() => {
            if (ready && bar.getBoundingClientRect().width !== measuredWidth) {
              measure();
            }
          })
        : null;
    resized?.observe(bar);
    reduced.addEventListener("change", measure);

    /* Off the screen, or wholly under the sticky bar above it, it stands still. */
    const header = bar.previousElementSibling;
    const covered =
      header instanceof HTMLElement && getComputedStyle(header).position === "sticky"
        ? Math.ceil(header.getBoundingClientRect().height)
        : 0;
    const seen =
      typeof IntersectionObserver === "function"
        ? new IntersectionObserver(([entry]) => setOffScreen(entry?.isIntersecting !== true), {
            rootMargin: `-${covered}px 0px 0px 0px`,
          })
        : null;
    seen?.observe(bar);

    const visibility = (): void => setTabHidden(document.visibilityState === "hidden");
    visibility();
    document.addEventListener("visibilitychange", visibility);

    return () => {
      cancelled = true;
      resized?.disconnect();
      seen?.disconnect();
      reduced.removeEventListener("change", measure);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [live]);

  const adHref = useAdParamsHref();
  const paused = touched || offScreen || tabHidden;
  const still = (): void => setTouched(true);
  const go = (): void => setTouched(false);

  return (
    <Link
      ref={barRef}
      href={adHref("/reviews")}
      /* Not fetched ahead: the ad's visitor is here to choose a design. */
      prefetch={false}
      data-review-ticker=""
      onClick={() => clarityEvent("review_ticker_tap")}
      onTouchStart={still}
      onTouchEnd={go}
      onTouchCancel={go}
      className="lifafa-ticker relative block h-9 overflow-hidden border-b border-[var(--lifafa-hairline)] bg-[var(--lifafa-ink-raised)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--lifafa-marigold)]"
    >
      <span className="sr-only">Reviews from families: </span>
      <span
        data-running={duration !== null ? "" : undefined}
        data-paused={paused ? "" : undefined}
        className="lifafa-ticker-track flex h-full w-max items-center text-[0.8125rem] leading-none whitespace-nowrap"
        style={
          duration !== null
            ? ({ "--lifafa-ticker-duration": `${duration}s` } as CSSProperties)
            : undefined
        }
      >
        {/* The first half: the first round read out, the rest only for the eye. */}
        <span className="flex shrink-0">
          {Array.from({ length: rounds }, (_, index) => (
            <Group
              key={index}
              reviews={reviews}
              hidden={index > 0}
              groupRef={index === 0 ? groupRef : undefined}
            />
          ))}
        </span>
        {/* The second half, the same again, where the first half began once the track has moved by half. */}
        <span aria-hidden="true" className="flex shrink-0">
          {Array.from({ length: rounds }, (_, index) => (
            <Group key={index} reviews={reviews} hidden={false} />
          ))}
        </span>
      </span>
      {/* The line fades into the bar at both ends. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-5"
        style={{ background: "linear-gradient(to right, var(--lifafa-ink-raised), transparent)" }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-5"
        style={{ background: "linear-gradient(to left, var(--lifafa-ink-raised), transparent)" }}
      />
    </Link>
  );
}
