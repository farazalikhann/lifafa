"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { ART } from "@/templates/mulmul/art";
import styles from "@/templates/mulmul/mulmul.module.css";
import { mulmulCopy, mulmulFonts } from "@/templates/mulmul/shared";
import { useEnter } from "@/templates/mulmul/useEnter";
import { useNear } from "@/templates/mulmul/useNear";
import type { CardLanguage } from "@/types/card";

/* The card drawn out of the potli and grown into the panel. */
const OPEN_MS = 1000;
/* The card folded back down and slid into the potli. */
const RETURN_MS = 950;
/* How far into the open the form starts to fade in. */
const WORDS_AFTER_MS = 750;
/* The potli moving to its new place under the panel, or up under the thank-you. */
const SETTLE_MS = 500;
/* The petals thrown from the potli's mouth once the card is back in it: twelve at most. */
const BURST = 12;
const BURST_MS = 1100;
/* How the card leans in the potli, and once it is drawn up out of it. */
const LEAN_IN = 29;
const LEAN_OUT = 8;
const EASE = "cubic-bezier(0.3, 0.7, 0.2, 1)";

/**
 * "closed": the potli with the card peeking from it, and "Open your reply".
 * "open": the card drawn out into a panel round the form, the potli under it.
 * "returning": the reply sent; the card folding back down into the potli.
 * "done": the card back in the potli, and the thank-you over it.
 */
type View = "closed" | "open" | "returning" | "done";

/** The card in the potli, unturned, where it sits now: its middle on the page, and its size. */
interface CardPlace {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The card's place, read off the card in the potli (its layout box, which its lean does not change). */
function cardPlace(card: HTMLElement, potli: HTMLElement): CardPlace {
  const box = potli.getBoundingClientRect();

  return {
    x: box.left + card.offsetLeft + card.offsetWidth / 2,
    y: box.top + card.offsetTop + card.offsetHeight / 2,
    width: card.offsetWidth,
    height: card.offsetHeight,
  };
}

/**
 * The transform, about the panel's top left corner, that lays the panel
 * (`art`, where it is now) exactly over the card at `place`, leaning
 * `lean` degrees and moved `rise` px up.
 */
function onCard(art: DOMRect, place: CardPlace, lean: number, rise: number): string {
  const sx = place.width / art.width;
  const sy = place.height / art.height;
  const turn = (lean * Math.PI) / 180;
  const half = { x: place.width / 2, y: place.height / 2 };
  /* Where the panel's corner goes: the card's middle, less its half size turned with it. */
  const corner = {
    x: place.x - (half.x * Math.cos(turn) - half.y * Math.sin(turn)),
    y: place.y - rise - (half.x * Math.sin(turn) + half.y * Math.cos(turn)),
  };

  return `translate(${(corner.x - art.left).toFixed(1)}px, ${(corner.y - art.top).toFixed(1)}px) rotate(${lean}deg) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
}

const HOME = "translate(0px, 0px) rotate(0deg) scale(1, 1)";

/**
 * The reply, in a blush potli: "Open your reply" draws the ivory card up
 * out of it, and the card grows into a panel with the card's own reply form
 * on it.
 *
 * ONLY THE POTLI AND THE CARD. What is on the card is the card's own reply
 * form, or its confirmation and the guest's pass, handed in as they are:
 * Accept, Decline, Maybe, how many are coming, every check and the request
 * itself are the shared form's (`replyTheme` in shared.ts sets them in rose
 * brown on ivory).
 *
 * THE CARD COMES OUT: the potli's picture is swapped for the same picture
 * cut off above its gathered mouth, with our own card (rsvp-card.webp) in
 * the card's place behind it; the panel round the form, which is that card
 * in nine (border-image), is laid exactly over it, drawn up out of the
 * potli, straightened and grown to its full size (one Web Animation,
 * measured once at the tap) as the potli settles under it. The form fades
 * in on it.
 *
 * THE REPLY SENT, the confirmation is held unseen while the card folds back
 * down and slides into the potli; the potli's own picture comes back with
 * the card peeking from it, a small burst of embroidered petals (twelve at
 * most) is thrown from its mouth, and the thank-you appears over it on a
 * plain ivory panel. "Change my reply" draws the card out again.
 *
 * Under reduced motion every change is a fade, and there is no burst.
 */
export default function MulmulRsvpFrame({
  children,
  stage = "form",
  language = "en",
}: {
  children: ReactNode;
  stage?: "form" | "confirmed";
  language?: CardLanguage;
  guestName?: string;
}): ReactElement {
  const { ref, entered } = useEnter<HTMLDivElement>();
  const near = useNear<HTMLDivElement>();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const copy = mulmulCopy(language);
  const fonts = mulmulFonts("royal");

  const [view, setView] = useState<View>(stage === "confirmed" ? "done" : "closed");
  const [wordsIn, setWordsIn] = useState<boolean>(stage === "confirmed");
  const [burst, setBurst] = useState<number>(0);

  const potliRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const holderRef = useRef<HTMLDivElement>(null);
  const artRef = useRef<HTMLSpanElement>(null);
  const burstRef = useRef<HTMLSpanElement>(null);
  const viewNow = useRef<View>(view);
  viewNow.current = view;
  const previousStage = useRef(stage);
  const timers = useRef<number[]>([]);
  /* What the open measured before the panel was drawn: the card in the potli, the potli's top, the scroll. */
  const before = useRef<{
    card: CardPlace;
    potliTop: number;
    scrollY: number;
  } | null>(null);
  /* The panel's height while the form is on it, kept for the card's way back. */
  const formHeight = useRef<number>(0);
  /* Where the potli's top was before the panel came or went, for it to settle from. */
  const settleFrom = useRef<number | null>(null);

  const later = (ms: number, run: () => void): void => {
    timers.current.push(window.setTimeout(run, ms));
  };

  useEffect(
    () => () => {
      for (const timer of timers.current) {
        window.clearTimeout(timer);
      }
    },
    [],
  );

  /* The panel's height, kept as the form on it grows and shrinks; read only by the card's way back. */
  useEffect(() => {
    const holder = holderRef.current;

    if (view !== "open" || holder === null || typeof ResizeObserver === "undefined") {
      return;
    }

    formHeight.current = holder.offsetHeight;
    const observer = new ResizeObserver(() => {
      formHeight.current = holder.offsetHeight;
    });
    observer.observe(holder);

    return () => observer.disconnect();
  }, [view]);

  /** Measures what the open moves from, then draws the panel. */
  const drawOut = (): void => {
    const potli = potliRef.current;
    const card = cardRef.current;

    before.current =
      potli !== null && card !== null
        ? {
            card: cardPlace(card, potli),
            potliTop: potli.getBoundingClientRect().top,
            scrollY: window.scrollY,
          }
        : null;
    setWordsIn(reducedMotion);
    setView("open");
  };

  /* The potli, from where it was to where it is now: one transform, back to nothing. */
  const settlePotli = (fromTop: number): void => {
    const potli = potliRef.current;

    if (potli === null || typeof potli.animate !== "function") {
      return;
    }

    const shift = fromTop - potli.getBoundingClientRect().top;

    if (Math.abs(shift) > 1) {
      potli.animate([{ transform: `translate3d(0, ${shift}px, 0)` }, { transform: "translate3d(0, 0, 0)" }], {
        duration: SETTLE_MS,
        easing: EASE,
      });
    }
  };

  /* The potli to its new place, before the frame that would show it jump there. */
  useLayoutEffect(() => {
    if (view !== "done" || settleFrom.current === null) {
      return;
    }

    const from = settleFrom.current;
    settleFrom.current = null;
    settlePotli(from);
  });

  /* ───── The open: the card drawn up out of the potli and grown into the panel. ───── */

  useLayoutEffect(() => {
    if (view !== "open" || before.current === null) {
      return;
    }

    const measured = before.current;
    before.current = null;

    /* The panel is drawn above the potli: the page stays where the guest had it, with the panel's top where the potli was. */
    if (window.scrollY !== measured.scrollY) {
      window.scrollTo({
        top: measured.scrollY,
        behavior: "instant" as ScrollBehavior,
      });
    }

    const art = artRef.current;

    if (reducedMotion || art === null || typeof art.animate !== "function") {
      setWordsIn(true);
      return;
    }

    const box = art.getBoundingClientRect();
    const rise = measured.card.height * 0.62;

    art.animate(
      [
        { transform: onCard(box, measured.card, LEAN_IN, 0), offset: 0 },
        { transform: onCard(box, measured.card, LEAN_OUT, rise), offset: 0.38 },
        { transform: HOME, offset: 1 },
      ],
      { duration: OPEN_MS, easing: "cubic-bezier(0.4, 0.1, 0.25, 1)" },
    );
    settlePotli(measured.potliTop);
    later(WORDS_AFTER_MS, () => setWordsIn(true));
  }, [view, reducedMotion]);

  /* ───── The reply landing, or "Change my reply": told by the page, through `stage`. ───── */

  useLayoutEffect(() => {
    const was = previousStage.current;
    previousStage.current = stage;

    if (was === stage) {
      return;
    }

    /* "Change my reply": the card drawn out again, from the potli under the thank-you. */
    if (stage === "form") {
      const potli = potliRef.current;
      const card = cardRef.current;

      before.current =
        potli !== null && card !== null
          ? {
              card: cardPlace(card, potli),
              potliTop: potli.getBoundingClientRect().top,
              scrollY: window.scrollY,
            }
          : null;
      setWordsIn(reducedMotion);
      setView("open");
      return;
    }

    /* The reply sent. Not open (nothing to fold away): straight to the thank-you. */
    if (viewNow.current !== "open" || reducedMotion) {
      setView("done");
      setWordsIn(true);
      return;
    }

    const holder = holderRef.current;
    const art = artRef.current;
    const potli = potliRef.current;
    const card = cardRef.current;

    if (holder === null || art === null || potli === null || card === null || typeof art.animate !== "function") {
      setView("done");
      setWordsIn(true);
      return;
    }

    /* The panel keeps the form's height while the card goes, so nothing under it moves until it has. */
    holder.style.minHeight = `${formHeight.current}px`;
    setWordsIn(false);
    setView("returning");

    const box = art.getBoundingClientRect();
    const place = cardPlace(card, potli);
    const rise = place.height * 0.62;

    art.animate(
      [
        { transform: HOME, opacity: 1, offset: 0 },
        {
          transform: onCard(box, place, LEAN_OUT, rise),
          opacity: 1,
          offset: 0.6,
        },
        { transform: onCard(box, place, LEAN_IN, 0), opacity: 1, offset: 0.86 },
        {
          transform: onCard(box, place, LEAN_IN, -place.height * 0.35),
          opacity: 0,
          offset: 1,
        },
      ],
      {
        duration: RETURN_MS,
        easing: "cubic-bezier(0.45, 0.05, 0.3, 1)",
        fill: "forwards",
      },
    );

    later(RETURN_MS, () => {
      /* The potli settles up under the thank-you, from where it was under the form. */
      settleFrom.current = potliRef.current?.getBoundingClientRect().top ?? null;
      holder.style.minHeight = "";
      setView("done");
      setBurst((count) => count + 1);
      /* The thank-you, once the petals are on their way. */
      later(260, () => setWordsIn(true));
    });
  }, [stage, reducedMotion]);

  /* ───── The petals from the potli's mouth. ───── */

  useEffect(() => {
    const layer = burstRef.current;

    if (burst === 0 || layer === null || reducedMotion) {
      return;
    }

    const petals = Array.from(layer.children) as HTMLElement[];

    petals.forEach((petal, index) => {
      if (typeof petal.animate !== "function") {
        return;
      }

      /* Thrown up and out in a fan, each its own way, and falling a little as it fades. */
      const angle = -160 + (140 * index) / (BURST - 1) + ((index * 37) % 11) - 5;
      const reach = 70 + ((index * 53) % 40);
      const turn = (Math.PI * angle) / 180;
      const x = Math.cos(turn) * reach;
      const y = Math.sin(turn) * reach;
      const spin = ((index * 97) % 240) - 120;
      const size = 0.7 + ((index * 29) % 5) / 10;

      petal.animate(
        [
          {
            transform: `translate3d(0, 0, 0) rotate(0deg) scale(${size * 0.4})`,
            opacity: 0,
          },
          { opacity: 1, offset: 0.15 },
          {
            transform: `translate3d(${x}px, ${y}px, 0) rotate(${spin * 0.7}deg) scale(${size})`,
            opacity: 1,
            offset: 0.6,
          },
          {
            transform: `translate3d(${x * 1.15}px, ${y + 46}px, 0) rotate(${spin}deg) scale(${size})`,
            opacity: 0,
          },
        ],
        {
          duration: BURST_MS,
          delay: index * 18,
          easing: "cubic-bezier(0.2, 0.7, 0.3, 1)",
          fill: "both",
        },
      );
    });
  }, [burst, reducedMotion]);

  /* ───── Drawing. ───── */

  const cardOut = view === "open" || view === "returning";

  return (
    <div
      ref={(element) => {
        ref.current = element;
        near.ref.current = element;
      }}
      lang={language}
      className={`${styles.palette} ${styles.blush} ${near.near ? styles.blushArt : ""}`}
    >
      <div className={`${styles.reply} ${entered ? styles.revealIn : ""}`}>
        {/*
          The form is on the page from the start, unseen while the card is in
          the potli: the page fetches the form's own code only when it is
          first drawn, and the card is sized to the form at the tap.
        */}
        <div
          ref={holderRef}
          hidden={view === "closed"}
          className={view === "done" ? `${styles.thanks} ${wordsIn ? styles.thanksIn : ""}` : styles.panel}
          style={view === "done" && !wordsIn ? { opacity: 0 } : undefined}
        >
          {cardOut ? (
            <span ref={artRef} aria-hidden="true" className={`${styles.panelArt} ${styles.panelArtNear}`} />
          ) : null}
          <div
            className={styles.panelWords}
            style={{
              opacity: wordsIn ? 1 : 0,
              pointerEvents: wordsIn ? undefined : "none",
              transitionDuration: view === "returning" ? "160ms" : undefined,
            }}
            aria-hidden={wordsIn ? undefined : true}
          >
            {children}
          </div>
        </div>

        <div ref={potliRef} className={`${styles.reveal} ${styles.potli}`}>
          {/*
            Where the picture's own card is, unseen: what the panel is laid
            over as it is drawn out, and folded back to on its way home.
          */}
          <span ref={cardRef} aria-hidden="true" className={styles.potliCard} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ART.potli}
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            draggable={false}
            className={`${styles.potliPicture} ${cardOut ? styles.potliEmpty : ""}`}
          />
          <span ref={burstRef} aria-hidden="true" className={styles.burst}>
            {burst > 0 && !reducedMotion
              ? Array.from({ length: BURST }, (_, index) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={`${burst}-${index}`} src={ART.petal} alt="" draggable={false} />
                ))
              : null}
          </span>
        </div>

        {view === "closed" ? (
          <button
            type="button"
            className={`${styles.reveal} ${styles.button}`}
            style={{ ...fonts.heading, transitionDelay: "160ms" }}
            onClick={drawOut}
          >
            {copy.openReply}
          </button>
        ) : null}
      </div>
    </div>
  );
}
