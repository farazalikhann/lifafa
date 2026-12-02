import type { CoverFilmTiming } from "@/types/coverAnimation";

/*
  Mulmul's opening, apart from its drawing so the config can read it without
  fetching the cover. Every time is in ms from the moment the opening starts
  (the tap, once the screen has settled). See Cover.tsx for what each part
  does.

    0               the film starts over the veil, which is its first frame
    + FILM_MS       it ends on the arch, the card's hero; the card is let go
    + END_FADE_MS   the cover fades onto the hero, the same picture, and the
                    hero's words come up in three steps

  The film not ready, failing or stalling: the veil slides down and out as
  the arch fades in under it (FALLBACK_MS), then the same fade.

  The shell's own timers are only the longest the opening may take: the
  cover tells the shell when the film has really ended (`retime`), so a film
  that starts late is not cut short.
*/

/* The film is 5.2s long, played at its own speed. */
export const FILM_MS = 5200;
export const END_FADE_MS = 450;
export const FALLBACK_MS = 1200;
/* Room for a film that starts a moment late, before the shell gives up on it. */
const SLACK_MS = 1500;

const durationMs = FILM_MS + END_FADE_MS + SLACK_MS;

/** The film's timing, for the shell. */
export const FILM_TIMING: CoverFilmTiming = {
  durationMs,
  revealAt: (durationMs - END_FADE_MS) / durationMs,
  /* The swish goes with the first movement of the veil. */
  soundDelayMs: 0,
};

/** The drawn cover's own numbers, which the shell keeps for when the film cannot play. */
export const FALLBACK_TIMING = {
  durationMs: FALLBACK_MS + END_FADE_MS,
  revealAt: FALLBACK_MS / (FALLBACK_MS + END_FADE_MS),
} as const;
