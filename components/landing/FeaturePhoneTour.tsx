"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactElement } from "react";
import Link from "next/link";
import PendingLabel from "@/components/network/PendingLabel";
import { TEXT_LINK } from "@/components/landing/styles";
import GalleryPhone from "@/components/wizard/GalleryPhone";
import { useAdParamsHref } from "@/hooks/useAdParamsHref";
import { clarityEvent } from "@/lib/clarity";

/** One part of the card: its note beside the phone, and its screen in it. Plain data, from the server. */
export interface FeatureNote {
  id: string;
  title: string;
  /** The few words the annotation beside the phone shows. */
  short: string;
  line: string;
  /** The screen, 560x1212 (a 390x844 phone at a little under 1.5x). */
  src: string;
  alt: string;
  /** The page's colour: the screen until its picture arrives, and the status bar over it. */
  ground: string;
}

/*
  A screen is the 390x844 picture under a 56px status bar, where the phone's
  island sits clear of the page: 390 by 900 in all.
*/
const SCREEN_RATIO = "390 / 900";
const STATUS_BAR = `${(56 / 900) * 100}%`;
/** How much of a screen must show before it is the one being looked at. */
const SCREEN_SHOWN = 0.6;
/** How much of a note card must show before the carousel is on it. */
const NOTE_SHOWN = 0.75;
/** The rest of the screens wait for the first; never longer than this. */
const FIRST_SCREEN_WAIT_MS = 4000;

/** Who moved last: the visitor in the phone, the visitor in the notes, or nobody yet. */
type Driver = "phone" | "notes" | null;

/**
 * The phone that scrolls through a real card, and its notes.
 *
 * THE PHONE is GalleryPhone holding a native vertical scroller with
 * mandatory scroll snap: one screen per note, the browser's own scrolling
 * and nothing in script while it moves. Nothing stops it handing the scroll
 * back: past its first or last screen the page scrolls on as usual
 * (overscroll is left at auto).
 *
 * THE NOTES are a list of buttons: a carousel of cards under the phone up to
 * 1024px (one card, the next peeking, a progress bar), and a column beside
 * the sticky phone from there.
 *
 * TWO WAYS, ONE LEADING. The screen showing in the phone and the card the
 * carousel rests on are each read with an IntersectionObserver. Whichever
 * one the visitor last touched leads (pointer, wheel or key on it), and only
 * its changes move the other: the other's scrolling is only following, so
 * the screens or cards it passes on the way never turn back into moves. A tap
 * on a note leads from the notes. Every move is a scrollTo on the phone or the
 * carousel, never on the page.
 *
 * NOTHING IS FETCHED until the section is about a screen away and the page
 * has loaded (as the Premium carousel waits): then the first screen, then
 * the rest once it is in.
 *
 * Reduced motion: every move is instant and the arrow is not drawn.
 */
export default function FeaturePhoneTour({
  notes,
  demoHref,
}: {
  notes: readonly FeatureNote[];
  demoHref: string;
}): ReactElement {
  const rootRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState(0);
  const activeRef = useRef(0);
  const driver = useRef<Driver>(null);
  const reducedRef = useRef(false);
  const desktopRef = useRef(false);
  const scrollSent = useRef(false);
  /* 0: nothing asked for. 1: the first screen. 2: every screen. */
  const [loading, setLoading] = useState<0 | 1 | 2>(0);
  /* Once in view, the arrow draws itself the first time. */
  const [seen, setSeen] = useState(false);
  const screenId = useId();
  /* The ad's tags, carried on to the demo; see hooks/useAdParamsHref.ts. */
  const adHref = useAdParamsHref();
  const count = notes.length;

  const show = useCallback((index: number): void => {
    activeRef.current = index;
    setActive(index);
  }, []);

  /** Scrolls the phone to screen `index`. */
  const scrollPhoneTo = useCallback((index: number): void => {
    const screen = screenRef.current;

    if (screen === null) {
      return;
    }

    screen.scrollTo({
      top: index * screen.clientHeight,
      behavior: reducedRef.current ? "auto" : "smooth",
    });
  }, []);

  /** Scrolls the carousel to note `index`. Nothing to do from 1024px, where the notes are a column. */
  const scrollNotesTo = useCallback((index: number): void => {
    const list = listRef.current;
    const item = list?.children[index] as HTMLElement | undefined;
    const first = list?.firstElementChild as HTMLElement | null | undefined;

    if (desktopRef.current || list == null || item === undefined || first == null) {
      return;
    }

    list.scrollTo({
      left: item.offsetLeft - first.offsetLeft,
      behavior: reducedRef.current ? "auto" : "smooth",
    });
  }, []);

  /* Reduced motion and the desktop layout, kept current. */
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const wide = window.matchMedia("(min-width: 1024px)");
    const read = (): void => {
      reducedRef.current = motion.matches;
      desktopRef.current = wide.matches;
    };

    read();
    motion.addEventListener("change", read);
    wide.addEventListener("change", read);

    return () => {
      motion.removeEventListener("change", read);
      wide.removeEventListener("change", read);
    };
  }, []);

  /*
    The screens are asked for once the section is about a screen away AND the
    page has loaded and had a quiet moment: on a tall phone the section is
    within a screen of the first one, and its pictures must not compete with
    the hero's font or the carousel's first poster.
  */
  useEffect(() => {
    const root = rootRef.current;

    if (root === null) {
      return;
    }

    let near = false;
    let settled = false;
    let idle: number | undefined;
    let timeout: number | undefined;
    const start = (): void => {
      if (near && settled) {
        setLoading((value) => (value === 0 ? 1 : value));
      }
    };
    const settle = (): void => {
      const done = (): void => {
        settled = true;
        start();
      };

      if (typeof window.requestIdleCallback === "function") {
        idle = window.requestIdleCallback(done, { timeout: 2000 });
      } else {
        timeout = window.setTimeout(done, 200);
      }
    };

    if (document.readyState === "complete") {
      settle();
    } else {
      window.addEventListener("load", settle, { once: true });
    }

    const approach = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          near = true;
          approach.disconnect();
          start();
        }
      },
      { rootMargin: "100% 0px" },
    );
    approach.observe(root);

    const inView = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true);
          inView.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    inView.observe(root);

    return () => {
      window.removeEventListener("load", settle);
      if (idle !== undefined) window.cancelIdleCallback(idle);
      window.clearTimeout(timeout);
      approach.disconnect();
      inView.disconnect();
    };
  }, []);

  /* The rest of the screens, should the first never answer. */
  useEffect(() => {
    if (loading !== 1) {
      return;
    }

    const timer = window.setTimeout(() => setLoading(2), FIRST_SCREEN_WAIT_MS);

    return () => window.clearTimeout(timer);
  }, [loading]);

  /* The screen showing in the phone. Leads when the visitor last moved the phone (or nothing yet). */
  useEffect(() => {
    const screen = screenRef.current;

    if (screen === null) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting || entry.intersectionRatio < SCREEN_SHOWN) {
            continue;
          }

          const index = Number((entry.target as HTMLElement).dataset.index);

          if (driver.current === "notes" || index === activeRef.current) {
            continue;
          }

          show(index);
          scrollNotesTo(index);
        }
      },
      { root: screen, threshold: SCREEN_SHOWN },
    );

    for (const panel of screen.children) {
      observer.observe(panel);
    }

    /* The first scroll the visitor makes inside the phone, once. */
    const onScroll = (): void => {
      if (driver.current === "phone" && !scrollSent.current) {
        scrollSent.current = true;
        clarityEvent("feature_phone_scroll");
        screen.removeEventListener("scroll", onScroll);
      }
    };
    screen.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      observer.disconnect();
      screen.removeEventListener("scroll", onScroll);
    };
  }, [show, scrollNotesTo]);

  /* The note the carousel rests on. Leads only when the visitor last moved the notes. */
  useEffect(() => {
    const list = listRef.current;

    if (list === null) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting || entry.intersectionRatio < NOTE_SHOWN) {
            continue;
          }

          const index = Number((entry.target as HTMLElement).dataset.index);

          if (desktopRef.current || driver.current !== "notes" || index === activeRef.current) {
            continue;
          }

          show(index);
          scrollPhoneTo(index);
        }
      },
      { root: list, threshold: NOTE_SHOWN },
    );

    for (const item of list.children) {
      observer.observe(item);
    }

    return () => observer.disconnect();
  }, [show, scrollPhoneTo]);

  /** A tap on a note: the phone goes to its screen, and the carousel to its card. */
  const pick = (index: number): void => {
    driver.current = "notes";
    clarityEvent("feature_note_tap");
    show(index);
    scrollPhoneTo(index);
    scrollNotesTo(index);
  };

  const fromPhone = (): void => {
    driver.current = "phone";
  };
  const fromNotes = (): void => {
    driver.current = "notes";
  };

  return (
    <div ref={rootRef} className="mt-10 lg:mt-14 lg:px-24">
      <div className="lg:mx-auto lg:grid lg:max-w-[70rem] lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start lg:gap-x-14 xl:gap-x-20">
        {/* The phone, its annotation and its caption: first on a phone, on the right and sticky from 1024px. */}
        {/*
          --fp-w is the phone's width: about 260px on a phone (less on a narrow
          one, so the annotation keeps room beside it), and from 1024px as near
          320px as lets the phone and its caption fit under the header.
        */}
        <div className="[--fp-w:min(260px,62vw)] lg:sticky lg:top-[4.75rem] lg:col-start-2 lg:row-start-1 lg:[--fp-w:clamp(260px,calc((100vh_-_185px)/2.164),320px)]">
          <div className="mx-auto flex max-w-[32rem] items-start justify-end gap-2 px-4 sm:px-6 lg:max-w-none lg:flex-row-reverse lg:justify-start lg:gap-5 lg:px-0">
            <Annotation notes={notes} active={active} seen={seen} />

            <div className="w-[var(--fp-w)] shrink-0">
              <GalleryPhone fill ground={notes[0]?.ground ?? "#112b1a"} screenRatio={SCREEN_RATIO}>
                <div
                  ref={screenRef}
                  id={screenId}
                  role="region"
                  aria-label="A sample Lifafa card. Scroll inside the phone."
                  tabIndex={0}
                  onPointerDown={fromPhone}
                  onWheel={fromPhone}
                  onKeyDown={fromPhone}
                  className="lifafa-no-scrollbar absolute inset-x-0 top-0 h-full snap-y snap-mandatory overflow-x-hidden overflow-y-auto focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[var(--paper-gold)]"
                  /*
                    A whole number of pixels tall, so the eight screens end
                    exactly where the scroller does. At a fraction (496.69px)
                    the last snap point sat a fifth of a pixel short of the
                    end, the phone still "could" scroll, and a swipe at the
                    last screen stayed in it instead of moving the page on.
                    Where round() is unknown the style is dropped and h-full
                    stands.
                  */
                  style={{ height: "round(down, 100%, 1px)" }}
                >
                  {notes.map((note, index) => {
                    const asked = loading === 2 || (loading === 1 && index === 0);

                    return (
                      <div
                        key={note.id}
                        data-index={index}
                        className="flex h-full snap-start flex-col"
                        style={{ backgroundColor: note.ground }}
                      >
                        <div aria-hidden="true" className="shrink-0" style={{ height: STATUS_BAR }} />
                        {asked ? (
                          // eslint-disable-next-line @next/next/no-img-element -- already sized and compressed; fetched when this component says.
                          <img
                            src={note.src}
                            alt={note.alt}
                            width={560}
                            height={1212}
                            decoding="async"
                            fetchPriority={index === 0 ? "auto" : "low"}
                            draggable={false}
                            onLoad={index === 0 ? () => setLoading(2) : undefined}
                            onError={index === 0 ? () => setLoading(2) : undefined}
                            className="block min-h-0 w-full flex-1 object-cover object-top select-none"
                          />
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </GalleryPhone>
            </div>
          </div>

          {/* Under the phone: the whole width on a phone, the phone's own from 1024px. */}
          <div className="mt-5 px-5 text-center lg:w-[var(--fp-w)] lg:px-0">
            <p className="text-sm leading-snug text-balance text-[var(--paper-muted)]">
              A real Lifafa card. Scroll inside the phone.
            </p>
            <p className="mt-1">
              <Link
                href={adHref(demoHref)}
                prefetch={false}
                onClick={() => clarityEvent("feature_demo_click")}
                className={`${TEXT_LINK} text-[0.9375rem]`}
              >
                <PendingLabel>
                  <span>
                    Open the full demo <span aria-hidden="true">↗</span>
                  </span>
                </PendingLabel>
              </Link>
            </p>
          </div>
        </div>

        {/* The notes: a carousel up to 1024px, a column beside the phone from there. */}
        <div className="mt-10 lg:col-start-1 lg:row-start-1 lg:mt-0">
          <ol
            ref={listRef}
            role="list"
            aria-label="What every card includes"
            onPointerDown={fromNotes}
            onWheel={fromNotes}
            onKeyDown={fromNotes}
            className="lifafa-no-scrollbar relative flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto overscroll-x-contain px-5 py-1 sm:scroll-px-14 sm:px-14 lg:snap-none lg:flex-col lg:gap-2 lg:overflow-visible lg:px-0 lg:py-0"
          >
            {notes.map((note, index) => {
              const isActive = index === active;

              return (
                <li
                  key={note.id}
                  data-index={index}
                  className="flex w-[calc(100%-2rem)] max-w-[24rem] shrink-0 snap-start lg:w-auto lg:max-w-none"
                >
                  <button
                    type="button"
                    onClick={() => pick(index)}
                    aria-controls={screenId}
                    aria-current={isActive ? "true" : undefined}
                    className={`relative flex w-full flex-col items-start rounded-2xl border px-5 pt-4 pb-5 text-left transition-[border-color,background-color] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--paper-emerald)] motion-reduce:transition-none lg:py-4 lg:pl-7 ${
                      isActive
                        ? "border-[var(--paper-gold)] bg-[var(--paper-card)]"
                        : "border-[var(--paper-hairline)] bg-[var(--paper-card)]/70 lg:border-transparent lg:bg-transparent lg:hover:border-[var(--paper-hairline)]"
                    }`}
                  >
                    {/* From 1024px, an emerald mark down the active note's edge. */}
                    <span
                      aria-hidden="true"
                      className={`absolute top-5 bottom-5 left-0 hidden w-[3px] rounded-full bg-[var(--paper-emerald)] transition-opacity duration-200 motion-reduce:transition-none lg:block ${
                        isActive ? "opacity-100" : "opacity-0"
                      }`}
                    />
                    <span className="flex w-full items-center justify-between gap-3">
                      <span className="font-[family-name:var(--paper-display)] text-[1.625rem] leading-none font-semibold text-[var(--paper-gold-ink)] tabular-nums">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--paper-emerald)]/20 bg-[var(--paper-emerald)]/[0.06] px-2.5 py-0.5 text-xs font-semibold text-[var(--paper-emerald)]">
                        <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                          <path d="M3.5 8.5 L6.5 11.5 L12.5 4.5" />
                        </svg>
                        Included
                      </span>
                    </span>
                    <span className="mt-3 font-[family-name:var(--paper-display)] text-xl leading-snug font-semibold text-balance text-[var(--paper-ink)]">
                      {note.title}
                    </span>
                    <span className="mt-1.5 text-[0.9375rem] leading-[1.6] text-[var(--paper-muted)]">
                      {note.line}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          {/* How far through the eight the carousel is. Not from 1024px, where every note shows. */}
          <div
            aria-hidden="true"
            className="mx-5 mt-4 h-[3px] overflow-hidden rounded-full bg-[var(--paper-gold)]/20 sm:mx-14 lg:hidden"
          >
            <div
              className="h-full origin-left rounded-full bg-[var(--paper-emerald)] transition-transform duration-300 ease-out motion-reduce:transition-none"
              style={{ transform: `scaleX(${(active + 1) / count})` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Beside the phone: the active note's few words, "Included in every card",
 * and a hand-drawn arrow at the phone. The words cross-fade (every note's
 * are stacked in one cell, so the box never changes size), and the arrow is
 * drawn again on each change. Left of the phone pointing right, then right of
 * it pointing left from 1024px. Decorative: the notes say it all.
 */
function Annotation({
  notes,
  active,
  seen,
}: {
  notes: readonly FeatureNote[];
  active: number;
  seen: boolean;
}): ReactElement {
  /* A new key draws the arrow again: on each change, and once the section is first in view. */
  const draw = `${active}-${seen ? 1 : 0}`;

  return (
    <div
      aria-hidden="true"
      className="min-w-0 flex-1 pt-[calc(var(--fp-w)*0.6)] lg:w-44 lg:flex-none lg:pt-[calc(var(--fp-w)*0.72)]"
    >
      {/* Bottom-aligned, so a one-line title sits on the line under it as a two-line one does. */}
      <div className="grid items-end">
        {notes.map((note, index) => (
          <p
            key={note.id}
            className={`col-start-1 row-start-1 font-[family-name:var(--paper-display)] text-[1.0625rem] leading-snug font-semibold text-balance text-[var(--paper-ink)] transition-opacity duration-300 ease-out motion-reduce:transition-none sm:text-xl ${
              index === active ? "opacity-100" : "opacity-0"
            }`}
          >
            {note.short}
          </p>
        ))}
      </div>
      <p className="mt-1 text-[0.8125rem] leading-snug font-semibold text-balance text-[var(--paper-gold-ink)]">
        Included in every card
      </p>
      <svg
        viewBox="0 0 120 64"
        className="mt-1 ml-auto block h-auto w-[min(100%,7rem)] text-[var(--paper-gold-ink)] lg:mr-auto lg:ml-0 lg:-scale-x-100"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path key={`line-${draw}`} pathLength={1} className="lifafa-fp-draw" d="M16 4 C 7 24, 20 48, 56 51 S 101 48, 115 44" />
        <path key={`head-${draw}`} pathLength={1} className="lifafa-fp-draw lifafa-fp-head" d="M104 35 L 116 44 L 103 53" />
      </svg>
    </div>
  );
}
