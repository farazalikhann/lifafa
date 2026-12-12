"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { bgmUrl, type BgmTrack } from "@/lib/bgm";

/** How long a preview plays. */
export const PREVIEW_SECONDS = 10;

/** The last part of a preview, faded out where the browser lets a page set the volume. */
const FADE_OUT_MS = 800;
const FADE_STEP_MS = 50;

/**
 * Ten seconds of a background music track, for a host choosing one in step 3
 * and the admin choosing a design's in /admin/cards.
 *
 * One at a time: starting another stops the first, and a second press on the
 * one playing stops it. Nothing is fetched until a press. Stopped when the
 * component goes, and when the tab is hidden. A track that cannot play (no
 * file, a format the phone cannot decode, a refusal) simply shows stopped.
 */
export function useTrackPreview(): {
  /** The id of the track playing now, or null. */
  playing: string | null;
  toggle: (track: BgmTrack) => void;
  stop: () => void;
} {
  const [playing, setPlaying] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timersRef = useRef<number[]>([]);

  const stop = useCallback((): void => {
    for (const timer of timersRef.current) {
      window.clearTimeout(timer);
      window.clearInterval(timer);
    }
    timersRef.current = [];

    const audio = audioRef.current;
    audioRef.current = null;

    if (audio !== null) {
      audio.pause();
      /* Unsourced, so the browser lets go of what it buffered. */
      audio.removeAttribute("src");
      audio.load();
    }

    setPlaying(null);
  }, []);

  const toggle = useCallback(
    (track: BgmTrack): void => {
      const wasPlaying = audioRef.current !== null && playing === track.id;
      stop();

      if (wasPlaying) {
        return;
      }

      const audio = new Audio(bgmUrl(track));
      audio.preload = "auto";
      audioRef.current = audio;
      setPlaying(track.id);

      const ended = (): void => {
        if (audioRef.current === audio) {
          stop();
        }
      };

      audio.addEventListener("ended", ended);
      audio.addEventListener("error", ended);

      void audio.play().then(
        () => {
          if (audioRef.current !== audio) {
            return;
          }

          /* Ten seconds from when it is heard, the last of them faded out. */
          const fadeAt = window.setTimeout(() => {
            const started = performance.now();
            const fade = window.setInterval(() => {
              const left = Math.max(0, 1 - (performance.now() - started) / FADE_OUT_MS);

              try {
                audio.volume = left;
              } catch {
                /* An iPhone keeps its own volume; it simply stops. */
              }
            }, FADE_STEP_MS);
            timersRef.current.push(fade);
          }, PREVIEW_SECONDS * 1000 - FADE_OUT_MS);
          const stopAt = window.setTimeout(ended, PREVIEW_SECONDS * 1000);
          timersRef.current.push(fadeAt, stopAt);
        },
        ended,
      );
    },
    [playing, stop],
  );

  useEffect(() => {
    const hidden = (): void => {
      if (document.visibilityState === "hidden") {
        stop();
      }
    };

    document.addEventListener("visibilitychange", hidden);

    return () => {
      document.removeEventListener("visibilitychange", hidden);
      stop();
    };
  }, [stop]);

  return { playing, toggle, stop };
}
