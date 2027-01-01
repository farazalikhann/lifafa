"use client";

import { useCallback, useEffect, useRef, useState, type ReactElement } from "react";
import { cardCopy } from "@/lib/cardLanguage";
import { noteGuestChoice, registerMusic, resumeMusic, startSongWithPage } from "@/lib/cardMusic";
import type { CardLanguage } from "@/types/card";

/**
 * A guest's control over the card's background music.
 *
 * It never starts on its own. The guest's tap on the cover starts it (see
 * lib/cardMusic.ts): silently, inside that tap, which is the one moment every
 * mobile browser allows it, and up to its volume when the cover's own sound
 * has ended; or, where the browser still refuses, at the guest's next touch.
 * Until it is actually playing this shows it paused. A guest who pauses it
 * here has it paused for good: nothing but this button starts it again, and
 * the card's other sounds stay quiet too.
 *
 * The audio element is created here rather than rendered as JSX, so nothing
 * about it survives into the markup: no preload, no fetch, and no <audio> tag
 * that some future change could accidentally give an `autoplay` attribute to.
 */

/** Big enough for a thumb, on a card a guest is holding one handed. */
const BUTTON_SIZE = 44;

/**
 * Fetches a song whole once the page itself has loaded, and hands it to its
 * element from memory, so that the tap finds it there and no network can
 * interrupt it. A tap that comes first plays it from its address, as every
 * other card does, and this is called off. A fetch that fails changes nothing.
 *
 * Fetched rather than left to `preload`, which an iPhone does not honour.
 * Returns how to let go of it.
 */
function fetchAhead(audio: HTMLAudioElement, url: string): () => void {
  const stop = new AbortController();
  let held: string | null = null;

  const fetchIt = (): void => {
    fetch(url, { signal: stop.signal })
      .then((answer) => (answer.ok ? answer.blob() : null))
      .then((song) => {
        if (song === null || stop.signal.aborted || !audio.paused) {
          return;
        }

        held = URL.createObjectURL(song);
        audio.src = held;
        audio.preload = "auto";
        startSongWithPage(audio);
      })
      .catch(() => undefined);
  };

  const callOff = (): void => stop.abort();
  audio.addEventListener("play", callOff, { once: true });

  if (document.readyState === "complete") {
    fetchIt();
  } else {
    window.addEventListener("load", fetchIt, { once: true, signal: stop.signal });
  }

  return () => {
    stop.abort();
    audio.removeEventListener("play", callOff);

    if (held !== null) {
      URL.revokeObjectURL(held);
    }
  };
}

export default function MusicToggle({
  musicUrl,
  accent,
  surface,
  language,
  steady = false,
}: {
  /** Null on every card whose host never pasted a link, which is most of them. */
  musicUrl: string | null;
  accent: string;
  surface: string;
  /** The button has no visible words, but its label is read aloud and shown on hover. */
  language: CardLanguage;
  /**
   * The song is part of the card: it is fetched whole while the cover is still
   * closed, and goes on when the guest comes back to the page.
   *
   * Without this a song is asked for at the tap. On a slow network that is
   * seconds of nothing after the cover's own sound, on the first card a guest
   * opens and not on the next, which sounds like a song that stops.
   */
  steady?: boolean;
}): ReactElement | null {
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  /** Started once, by the cover's tap or the button: from then on a steady song is meant to be heard. */
  const startedRef = useRef(false);

  /*
    Built in an effect, and rebuilt only when the link itself changes.

    `new Audio()` touches the DOM, so it cannot happen during a render that also
    runs on the server. Keeping it in a ref rather than in state means changing
    tracks does not re-render, and the cleanup below is the only thing that ever
    tears one down.
  */
  useEffect(() => {
    if (musicUrl === null) {
      return;
    }

    const audio = new Audio(musicUrl);
    audio.loop = true;
    /* Nothing is fetched until it is played: by the cover's tap, or the button. */
    audio.preload = "none";
    audioRef.current = audio;
    /* For the cover's tap to start (lib/cardMusic.ts). */
    const release = registerMusic(audio);

    /*
      The button follows the element, not the other way round. A track that
      ends, stalls or fails after it started leaves the audio paused, and a
      button still showing "playing" would be lying about what the guest can
      hear.
    */
    const handlePause = (): void => setIsPlaying(false);
    const handlePlay = (): void => setIsPlaying(true);
    const handleStarted = (): void => {
      startedRef.current = true;
    };
    const handleEnded = (): void => setIsPlaying(false);
    const handleError = (): void => setIsPlaying(false);

    audio.addEventListener("pause", handlePause);
    /* A steady song's button says playing once it is heard: pressed while it loads, it must not pause it. */
    audio.addEventListener(steady ? "playing" : "play", handlePlay);
    audio.addEventListener("play", handleStarted);
    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("error", handleError);

    const letGo = steady ? fetchAhead(audio, musicUrl) : null;

    return () => {
      release();
      audio.removeEventListener("pause", handlePause);
      audio.removeEventListener(steady ? "playing" : "play", handlePlay);
      audio.removeEventListener("play", handleStarted);
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("error", handleError);

      /*
        Paused and unsourced, in that order. Leaving the src set keeps the
        browser holding the buffered audio for an element nothing points at any
        more, and on some builds keeps it playing over the page that replaced
        this one.
      */
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      letGo?.();

      startedRef.current = false;
      audioRef.current = null;
      setIsPlaying(false);
    };
  }, [musicUrl, steady]);

  /*
    Music stops when the guest leaves the tab and does not come back on its own.

    Returning to a tab that starts singing again is worse than returning to
    silence: the guest switched away for a reason, and by the time they come
    back the reason may still be true. The button is right there.

    A steady song is the exception: its host asked for it to go on, and a phone
    whose screen went dark for a moment had lost it for good. It goes on when
    they are back, and where the browser refuses that, or a call or another
    sound had stopped it, at their next touch of the card. Never once they have
    paused it themselves (resumeMusic).
  */
  useEffect(() => {
    const handleVisibility = (): void => {
      if (document.visibilityState === "hidden") {
        audioRef.current?.pause();
      } else if (steady && startedRef.current) {
        resumeMusic();
      }
    };

    /* The button's own press is the button's to answer. */
    const handleTouch = (event: Event): void => {
      const onButton = event.target instanceof Element && event.target.closest("[data-music-toggle]") !== null;

      if (startedRef.current && !onButton) {
        resumeMusic();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);

    if (steady) {
      document.addEventListener("touchend", handleTouch, { capture: true, passive: true });
      document.addEventListener("click", handleTouch, true);
    }

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      document.removeEventListener("touchend", handleTouch, true);
      document.removeEventListener("click", handleTouch, true);
    };
  }, [steady]);

  const handleToggle = useCallback((): void => {
    const audio = audioRef.current;

    if (audio === null) {
      return;
    }

    if (isPlaying) {
      noteGuestChoice(false);
      audio.pause();
      return;
    }

    noteGuestChoice(true);

    /*
      play() returns a promise that rejects for reasons a guest can do nothing
      about: a browser that wanted a different gesture, a link that 404s, a
      format this device cannot decode. All of them are handled the same way,
      which is to leave the button showing paused and say nothing. An error
      message over somebody's wedding invitation would be worse than silence.
    */
    void audio
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => setIsPlaying(false));
  }, [isPlaying]);

  if (musicUrl === null) {
    return null;
  }

  const { music } = cardCopy(language);
  const label = isPlaying ? music.pause : music.play;

  return (
    /*
      A zero height sticky row rather than a fixed element.

      `position: fixed` would pin this to the viewport, which is right on the
      guest's screen and wrong in the editor, where the card lives inside a
      phone frame and a fixed button would float outside it over the form.
      Sticky in a row of no height keeps it in the top right of whatever is
      doing the scrolling, and costs the layout nothing.
    */
    <div
      className="pointer-events-none sticky top-3 z-30 flex h-0 justify-end px-4"
    >
      <button
        type="button"
        data-music-toggle=""
        onClick={handleToggle}
        aria-label={label}
        aria-pressed={isPlaying}
        title={label}
        className="pointer-events-auto flex items-center justify-center rounded-full backdrop-blur-sm transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-95"
        style={{
          width: BUTTON_SIZE,
          height: BUTTON_SIZE,
          /*
            The card's own surface at three quarters, over a blur. A solid chip
            reads as a foreign object on a dark palette and vanishes on a light
            one; a translucent one takes the colour underneath it either way.
          */
          backgroundColor: `${surface}bf`,
          border: `1px solid ${accent}59`,
          color: accent,
          outlineColor: accent,
        }}
      >
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
          focusable="false"
        >
          {/* A quaver: stem, flag, and the note head under it. */}
          <path d="M9 18V5l10-2v13" />
          <circle cx="6.5" cy="18" r="2.5" />
          <circle cx="16.5" cy="16" r="2.5" />

          {/* Struck through while it is paused: what the guest hears now. */}
          {isPlaying ? null : <path d="M3 21 21 3" />}
        </svg>
      </button>
    </div>
  );
}
