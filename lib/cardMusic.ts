/**
 * The card's background music, started by the guest's tap on the cover.
 *
 * MusicToggle owns the music: its <audio> element, created in the browser
 * with nothing fetched until it is played, and the button that pauses and
 * plays it. It hands the element here (registerMusic), so the cover, which is
 * not part of the card, can start it from the one moment a phone allows it:
 * inside the guest's own tap.
 *
 * STARTED IN THE TAP ITSELF, SILENT. play() is called synchronously in the
 * cover's tap handler, muted, which is what unlocks an element on every
 * mobile browser (a play() after an await or a timer is refused there, and
 * that refusal was the music that sometimes never came). It plays on in
 * silence under the cover's own sound, and is faded in to its normal volume
 * when that sound has ended (an iPhone, which lets no page set an element's
 * volume, simply unmutes it then).
 *
 * UNLESS THE SONG IS THE OPENING (CoverAnimationOption `songFirst`): then it
 * is heard from the tap itself, and the cover's own recording is not played.
 *
 * REFUSED ANYWAY, it waits: the next pointerdown, touchend or keydown
 * anywhere on the page starts it, once, faded in the same way, and until then
 * the button shows it paused, which it is. A press on the music button itself
 * is left to the button.
 *
 * THE GUEST DECIDES. Once they have paused it with the button it is never
 * started again by anything but the button, and the card's other sounds can
 * ask whether they did (musicMutedByGuest). Not started at all under reduced
 * motion, when the cover makes no sound either. Every failure is silent: a
 * card that cannot play its music still opens.
 */

/** How long the music takes to come up to its volume once the cover's sound has ended. */
const FADE_MS = 4000;
const FADE_MS_BEFORE = 1500;
const FADE_STEP_MS = 50;
/*
  Under the card, not over it: at the element's own full volume a song came
  in as a blast. The button plays it at this too. An iPhone lets no page set
  it, and plays the song at the phone's own volume.
*/
const VOLUME = 0.4;
/* The element's own, full: how every card made before 29 Dec 2026 plays, and goes on playing. */
const VOLUME_BEFORE = 1;
/* A song that is the opening: no slow rise to bring it in, so it has to be heard from its first note. */
const VOLUME_FIRST = 0.6;
const FADE_MS_FIRST = 400;

let asBefore = false;
let songFirst = false;
let music: HTMLAudioElement | null = null;
let mutedByGuest = false;
let fadeTimer: number | null = null;
let disarm: (() => void) | null = null;

/** Whether this page's card is one made before the softer music (CardConfig `opening`); told by the cover, before any tap. */
export function playMusicAsBefore(before: boolean): void {
  asBefore = before;
}

/** Whether the song is this page's opening (CoverAnimationOption `songFirst`); told by the cover, before any tap. */
export function playSongFirst(first: boolean): void {
  songFirst = first;
}

function fullVolume(): number {
  if (asBefore) {
    return VOLUME_BEFORE;
  }

  return songFirst ? VOLUME_FIRST : VOLUME;
}

function fadeLength(): number {
  if (songFirst) {
    return FADE_MS_FIRST;
  }

  return asBefore ? FADE_MS_BEFORE : FADE_MS;
}

function stopFade(): void {
  if (fadeTimer !== null) {
    window.clearTimeout(fadeTimer);
    window.clearInterval(fadeTimer);
    fadeTimer = null;
  }
}

/** MusicToggle's element, while it has one; returns how to take it back. */
export function registerMusic(audio: HTMLAudioElement): () => void {
  music = audio;

  return () => {
    if (music === audio) {
      music = null;
      stopFade();
      disarm?.();
    }
  };
}

/** The guest pressed the music button: playing, or paused. */
export function noteGuestChoice(playing: boolean): void {
  mutedByGuest = !playing;
  stopFade();
  disarm?.();

  if (playing && music !== null) {
    music.muted = false;
    trySetVolume(music, fullVolume());
  }
}

/** Whether the guest has turned the card's music off. */
export function musicMutedByGuest(): boolean {
  return mutedByGuest;
}

/** The volume, where the browser lets a page set it (an iPhone does not, and may throw). */
function trySetVolume(audio: HTMLAudioElement, volume: number): void {
  try {
    audio.volume = volume;
  } catch {
    /* Left at the element's own. */
  }
}

/** Up from silence to its volume, in small steps; on an iPhone, simply unmuted. */
function fadeIn(audio: HTMLAudioElement): void {
  stopFade();

  if (mutedByGuest || audio.paused) {
    return;
  }

  trySetVolume(audio, 0);
  audio.muted = false;
  const started = performance.now();
  const fadeMs = fadeLength();
  const volume = fullVolume();

  fadeTimer = window.setInterval(() => {
    const share = Math.min(1, (performance.now() - started) / fadeMs);
    trySetVolume(audio, volume * share * share);

    if (share >= 1) {
      stopFade();
    }
  }, FADE_STEP_MS);
}

/** Refused in the tap: started by the guest's next touch or key anywhere, once. */
function waitForNextGesture(audio: HTMLAudioElement): void {
  disarm?.();
  const kinds = ["pointerdown", "touchend", "keydown"] as const;

  const onGesture = (event: Event): void => {
    const target = event.target instanceof Element ? event.target : null;
    off();

    /* The music button's own press is the button's to answer. */
    if (target?.closest("[data-music-toggle]") || mutedByGuest || music !== audio) {
      return;
    }

    audio.muted = false;

    if (asBefore) {
      trySetVolume(audio, fullVolume());
      void audio.play().catch(() => undefined);
      return;
    }

    trySetVolume(audio, 0);
    void audio.play().then(
      () => fadeIn(audio),
      () => undefined,
    );
  };

  const off = (): void => {
    for (const kind of kinds) {
      document.removeEventListener(kind, onGesture, true);
    }
    if (disarm === off) {
      disarm = null;
    }
  };

  for (const kind of kinds) {
    document.addEventListener(kind, onGesture, { capture: true, passive: true });
  }
  disarm = off;
}

/**
 * Called inside the guest's tap on the cover, synchronously: starts the music
 * muted, and brings it in `fadeInAfterMs` later, when the cover's sound has
 * ended. Does nothing for a card with no music or one the guest silenced.
 */
export function startMusicFromTap(fadeInAfterMs: number): void {
  const audio = music;

  if (audio === null || mutedByGuest) {
    return;
  }

  /* Already started silent by the tap, and now the cover is skipped: brought in sooner. */
  if (!audio.paused) {
    if (audio.muted) {
      stopFade();
      fadeTimer = window.setTimeout(() => fadeIn(audio), Math.max(0, fadeInAfterMs));
    }

    return;
  }

  audio.muted = true;
  let playing: Promise<void>;

  try {
    playing = audio.play() ?? Promise.resolve();
  } catch (cause) {
    playing = Promise.reject(cause);
  }

  void playing.then(
    () => {
      stopFade();
      fadeTimer = window.setTimeout(() => fadeIn(audio), Math.max(0, fadeInAfterMs));
    },
    () => {
      audio.muted = false;
      waitForNextGesture(audio);
    },
  );
}

/** Whether this card has a song the guest has not turned off. */
export function cardHasSong(): boolean {
  return music !== null && !mutedByGuest;
}

/**
 * For a song that is the opening (`songFirst`): called inside the guest's tap,
 * synchronously, and heard from there. Nothing to do where the browser had
 * already let it begin with the page (startSongWithPage).
 */
export function startSongInTap(): void {
  const audio = music;

  if (audio === null || mutedByGuest || (!audio.paused && !audio.muted)) {
    return;
  }

  stopFade();
  audio.muted = false;
  trySetVolume(audio, fullVolume());

  try {
    void audio.play().catch(() => waitForNextGesture(audio));
  } catch {
    waitForNextGesture(audio);
  }
}

/**
 * The same song, asked for as soon as it is there, before any tap. Nearly
 * every phone refuses a page that, and then it begins in the tap; the few
 * browsers that allow it play it with the window still closed.
 */
export function startSongWithPage(audio: HTMLAudioElement): void {
  if (!songFirst || music !== audio || mutedByGuest || !audio.paused || document.visibilityState !== "visible") {
    return;
  }

  trySetVolume(audio, fullVolume());
  void audio.play().catch(() => undefined);
}

/**
 * A steady song (MusicToggle) stopped by something other than the guest, a
 * call, another sound, the screen going dark: on again, up from silence. Up
 * from silence because it may have been stopped before it was ever brought in,
 * and would then play on muted. Does nothing once the guest has paused it.
 */
export function resumeMusic(): void {
  const audio = music;

  if (audio === null || mutedByGuest || (!audio.paused && audio.error === null)) {
    return;
  }

  /* Lost on the way, by a network that dropped: asked for again. */
  if (audio.error !== null) {
    audio.load();
  }

  void audio.play().then(
    () => fadeIn(audio),
    () => undefined,
  );
}
