"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactElement, type ReactNode } from "react";
import { holdMetaPixel } from "@/lib/metaPixel";
import type { WishReplyMode } from "@/lib/wish/replies";
import { WISH_THEMES, wishScenes, type WishData, type WishSceneId } from "@/lib/wish/wish";
import Confetti from "@/components/wish/Confetti";
import { usePageHidden, useReducedMotion } from "@/components/wish/hooks";
import { WishLayerContext } from "@/components/wish/layer";
import { WishMusicPlayer } from "@/components/wish/music";
import CakeScene from "@/components/wish/scenes/CakeScene";
import FinaleScene from "@/components/wish/scenes/FinaleScene";
import LanternsScene from "@/components/wish/scenes/LanternsScene";
import LetterScene from "@/components/wish/scenes/LetterScene";
import MemoriesScene from "@/components/wish/scenes/MemoriesScene";
import OpeningScene from "@/components/wish/scenes/OpeningScene";
import { HEART_PATH, type SceneProps } from "@/components/wish/scenes/types";
import styles from "@/components/wish/wish.module.css";

/** Stars in the sky: all on a phone of 400 px or wider, the first SMALL_STARS under that. */
const STARS = 28;
const SMALL_STARS = 20;
/** The longest the page waits for its first screen's faces before showing it anyway. */
const FONT_WAIT_MS = 2500;

/** The night sky: stars in seven groups that twinkle in turn. Fixed places, so the server and the page agree. */
function Stars(): ReactElement {
  return (
    <div className={styles.stars} aria-hidden="true">
      {Array.from({ length: 7 }, (_, group) => (
        <div key={group} className={styles.starGroup} style={{ animationDelay: `${group * 0.4}s` }}>
          {Array.from({ length: STARS }, (_, index) => index)
            .filter((index) => index % 7 === group)
            .map((index) => (
              <i
                key={index}
                className={`${styles.star} ${index >= SMALL_STARS ? styles.extra : ""}`}
                style={{ left: `${(index * 37.7) % 100}%`, top: `${(index * 53.3) % 100}%` }}
              />
            ))}
        </div>
      ))}
    </div>
  );
}

/**
 * The birthday wish, as the birthday person sees it: full screen, one scene at
 * a time (lib/wish/wish.ts says which), with progress dots, sound on or off,
 * and a way out.
 *
 * FIRST SCREEN. The server's HTML is the theme's sky with a beating heart; the
 * first scene comes in once its faces (Yeseva One and Nunito) have loaded, or
 * after 2.5 seconds whatever happens, so the opening is never drawn in one
 * face and redrawn in another.
 *
 * SOUND starts with the arrow, the first moment the person has tapped (browsers
 * allow nothing sooner), unless they turned it off; under reduced motion it
 * starts off. Everything stops while the tab is hidden.
 *
 * A PAGE of its own (the demo, /w/<code>) gets a <main> whose "Close" goes
 * to closeHref. Over another page (the editor's "Preview") it is a dialog
 * instead, closed by onClose, and the Meta Pixel is held while it is open, as
 * for a card's full screen preview (lib/metaPixel.ts).
 *
 * FOOTER: anything given (the demo's "Make yours for Rs 149") sits under the
 * stage, in the column, so the stage is that much shorter and the bar never
 * covers a scene or its buttons.
 */
export default function WishPlayer({
  wish,
  closeHref = "/wishes",
  onClose,
  createHref = null,
  notice,
  reply,
  footer,
}: {
  wish: WishData;
  /** Where "Close" (and Escape) goes on a page of its own. */
  closeHref?: string;
  /** Shown over another page: "Close" and Escape call this instead of going anywhere. */
  onClose?: () => void;
  /** Where "Make your own" goes; null leaves it out. */
  createHref?: string | null;
  /** A short strip under the top bar, such as "Preview, not shared yet". */
  notice?: string;
  /** What the finale does with a reaction or reply: saved on a paid /w, only described elsewhere (lib/wish/replies.ts). */
  reply: WishReplyMode;
  /** Under the stage, always in view: the demo's bar. */
  footer?: ReactNode;
}): ReactElement {
  const router = useRouter();
  const theme = WISH_THEMES[wish.theme];
  const scenes = useMemo(() => wishScenes(wish), [wish]);
  const [index, setIndex] = useState(0);
  /* A new round for "Watch again": every scene drawn afresh. */
  const [round, setRound] = useState(0);
  const [ready, setReady] = useState(false);
  const [layer, setLayer] = useState<HTMLElement | null>(null);
  const reduced = useReducedMotion();
  const hidden = usePageHidden();
  const [soundOn, setSoundOn] = useState(true);
  const music = useRef<WishMusicPlayer | null>(null);
  const musicStarted = useRef(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const photosHeld = useRef<HTMLImageElement[]>([]);
  const scene: WishSceneId = scenes[Math.min(index, scenes.length - 1)];
  const confettiColours = useMemo(() => [theme.pa, theme.ps, "#ffffff", "#ffcf5c"], [theme.pa, theme.ps]);

  const player = (): WishMusicPlayer => {
    music.current ??= new WishMusicPlayer();
    return music.current;
  };

  /* The first screen's faces, then the first scene; Caveat (the letter's hand) is fetched after, unhurried. */
  useEffect(() => {
    let settled = false;
    const show = (): void => {
      if (!settled) {
        settled = true;
        setReady(true);
        void document.fonts?.load('500 1em "Caveat"').catch(() => undefined);
      }
    };
    const timeout = window.setTimeout(show, FONT_WAIT_MS);
    const fonts = document.fonts;

    if (fonts === undefined || typeof fonts.load !== "function") {
      show();
    } else {
      void Promise.all(['400 1em "Yeseva One"', "400 1em Nunito", "700 1em Nunito", "800 1em Nunito"].map((face) => fonts.load(face))).then(show, show);
    }

    return () => {
      settled = true;
      window.clearTimeout(timeout);
    };
  }, []);

  /*
    The photos, fetched while the candles are being blown out, so a star opens
    onto its picture and not an empty frame. Never before the arrow: a page
    still counting down asks for none of them. Held here, so the browser keeps
    them until the polaroids are drawn.
  */
  const pastOpening = index > 0;

  useEffect(() => {
    if (pastOpening && photosHeld.current.length === 0) {
      photosHeld.current = wish.photos.map((photo) => {
        const image = new Image();

        image.decoding = "async";
        image.src = photo.src;
        return image;
      });
    }
  }, [pastOpening, wish.photos]);

  useEffect(() => {
    if (reduced) {
      setSoundOn(false);
    }
  }, [reduced]);

  useEffect(() => {
    music.current?.setHidden(hidden);
  }, [hidden]);

  useEffect(() => () => music.current?.dispose(), []);

  /* Over the editor or the maker's page it shows the birthday person's wish: no Meta Pixel while it is open. */
  const shownOverAPage = onClose !== undefined;

  useEffect(() => (shownOverAPage ? holdMetaPixel() : undefined), [shownOverAPage]);

  useEffect(() => {
    if (stageRef.current !== null) {
      stageRef.current.scrollTop = 0;
    }
  }, [index, round]);

  /* Over another page, the dialog takes the focus as it opens, so the keyboard starts inside it. */
  useEffect(() => {
    if (onClose !== undefined) {
      layer?.focus({ preventScroll: true });
    }
  }, [onClose, layer]);

  const next = useCallback(() => setIndex((current) => Math.min(current + 1, scenes.length - 1)), [scenes.length]);

  const replay = useCallback(() => {
    setIndex(0);
    setRound((current) => current + 1);
  }, []);

  const close = useCallback(() => {
    music.current?.stop();

    if (onClose !== undefined) {
      onClose();
    } else {
      router.push(closeHref);
    }
  }, [router, closeHref, onClose]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        close();
      }
    };

    window.addEventListener("keydown", onKey);

    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  const onShot = useCallback(() => {
    musicStarted.current = true;

    if (soundOn) {
      player().start(wish.music);
    }
  }, [soundOn, wish.music]);

  const toggleSound = (): void => {
    const on = !soundOn;

    setSoundOn(on);

    if (on && musicStarted.current) {
      player().start(wish.music);
    } else {
      music.current?.stop();
    }
  };

  const props: SceneProps = { wish, theme, reduced, hidden, next };
  const key = `${round}-${index}`;
  const overlay = onClose !== undefined;
  /* Over the editor, a dialog: a page has one <main>, and the editor holds it. */
  const Root = overlay ? "div" : "main";

  return (
    <Root
      ref={setLayer}
      className={styles.player}
      lang="en"
      role={overlay ? "dialog" : undefined}
      aria-modal={overlay ? true : undefined}
      tabIndex={overlay ? -1 : undefined}
      aria-label={`Birthday wish for ${wish.to.trim() || "you"}`}
      data-hidden={hidden ? "true" : undefined}
      style={{ "--pb": theme.pb, "--pb2": theme.pb2, "--pi": theme.pi, "--pa": theme.pa, "--ps": theme.ps } as CSSProperties}
    >
      <Stars />

      <div className={styles.top}>
        <div className={styles.dots} aria-hidden="true">
          {scenes.map((id, at) => (
            <i key={id} className={`${styles.dot} ${at <= index ? styles.dotOn : ""}`} />
          ))}
        </div>
        <p className="sr-only" aria-live="polite">
          {ready ? `${index + 1} / ${scenes.length}` : ""}
        </p>
        <button
          type="button"
          className={styles.pbtn}
          aria-pressed={soundOn}
          onPointerDown={() => player().unlock()}
          onClick={toggleSound}
        >
          {soundOn ? "Sound on" : "Sound off"}
        </button>
        {overlay ? (
          <button type="button" className={styles.pbtn} onClick={close}>
            Close
          </button>
        ) : (
          <Link href={closeHref} prefetch={false} className={styles.pbtn} onClick={() => music.current?.stop()}>
            Close
          </Link>
        )}
      </div>

      {notice !== undefined ? <p className={styles.notice}>{notice}</p> : null}

      <WishLayerContext.Provider value={layer}>
        <div ref={stageRef} className={styles.stage}>
          {!ready ? (
            <svg className={styles.loader} viewBox="100 30 100 90" role="img" aria-label="Opening">
              <path d={HEART_PATH} fill={theme.pa} />
            </svg>
          ) : scene === "opening" ? (
            <OpeningScene key={key} {...props} onGesture={() => player().unlock()} onShot={onShot} />
          ) : scene === "cake" ? (
            <CakeScene key={key} {...props} />
          ) : scene === "memories" ? (
            <MemoriesScene key={key} {...props} />
          ) : scene === "lanterns" ? (
            <LanternsScene key={key} {...props} />
          ) : scene === "letter" ? (
            <LetterScene key={key} {...props} />
          ) : (
            <FinaleScene key={key} {...props} onReplay={replay} createHref={createHref} reply={reply} />
          )}
        </div>
      </WishLayerContext.Provider>

      {footer}

      {ready && scene === "finale" && !reduced ? <Confetti key={key} colours={confettiColours} /> : null}
    </Root>
  );
}
