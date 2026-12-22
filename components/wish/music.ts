import { WISH_MUSIC, type WishMusicId } from "@/lib/wish/wish";

/** The four chords every mood walks through, a bar each (MIDI notes). */
const CHORDS: readonly (readonly number[])[] = [
  [60, 64, 67, 72],
  [57, 60, 64, 69],
  [53, 57, 60, 65],
  [55, 59, 62, 67],
];

/** How far ahead notes are put on the audio clock, and how often that is topped up. */
const LOOKAHEAD_S = 0.25;
const TICK_MS = 60;

type AudioContextClass = typeof AudioContext;

/**
 * A wish's background music, made in the browser with Web Audio: a little
 * tune over four chords, in one of three moods. No audio files.
 *
 * Notes are put on the audio clock a quarter of a second ahead, topped up every
 * 60 ms, so a busy page never makes the tune stumble. While the tab is hidden
 * the audio clock is suspended and nothing is scheduled; it carries on from
 * where it was when the tab comes back.
 *
 * Browsers start audio only from a tap: unlock() is called from one (iPhones
 * allow nothing else) and later start()s may then play from timers.
 */
export class WishMusicPlayer {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: number | undefined;
  private mood: WishMusicId = "lori";
  private step = 0;
  private nextAt = 0;
  private playing = false;
  private hidden = false;

  /** Make or wake the audio clock: call from a tap or key press. */
  unlock(): void {
    try {
      if (this.context === null) {
        const Context: AudioContextClass | undefined =
          window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextClass }).webkitAudioContext;

        if (Context === undefined) {
          return;
        }

        this.context = new Context();
        this.master = this.context.createGain();
        this.master.connect(this.context.destination);
      }

      if (!this.hidden) {
        void this.context.resume().catch(() => undefined);
      }
    } catch {
      this.context = null;
      this.master = null;
    }
  }

  start(mood: WishMusicId): void {
    this.unlock();
    this.stopNotes();

    if (this.context === null || this.master === null) {
      return;
    }

    this.mood = mood;
    this.step = 0;
    this.playing = true;
    this.master.gain.cancelScheduledValues(this.context.currentTime);
    this.master.gain.value = 1;
    this.nextAt = this.context.currentTime + 0.05;
    this.run();
  }

  /** Fade out and stop scheduling. */
  stop(): void {
    this.playing = false;
    this.stopNotes();

    if (this.context !== null && this.master !== null) {
      try {
        this.master.gain.setTargetAtTime(0, this.context.currentTime, 0.1);
      } catch {
        /* A closed context has nothing to fade. */
      }
    }
  }

  /** The tab was hidden or shown. */
  setHidden(hidden: boolean): void {
    this.hidden = hidden;

    if (this.context === null) {
      return;
    }

    if (hidden) {
      window.clearInterval(this.timer);
      this.timer = undefined;
      void this.context.suspend().catch(() => undefined);
    } else {
      void this.context
        .resume()
        .catch(() => undefined)
        .then(() => {
          if (this.playing && this.context !== null) {
            this.nextAt = Math.max(this.nextAt, this.context.currentTime + 0.05);
            this.run();
          }
        });
    }
  }

  /** For good: the page is going. */
  dispose(): void {
    this.stop();
    void this.context?.close().catch(() => undefined);
    this.context = null;
    this.master = null;
  }

  private run(): void {
    window.clearInterval(this.timer);
    this.timer = undefined;

    if (this.hidden || !this.playing) {
      return;
    }

    this.schedule();
    this.timer = window.setInterval(() => this.schedule(), TICK_MS);
  }

  private stopNotes(): void {
    window.clearInterval(this.timer);
    this.timer = undefined;
  }

  private note(midi: number, at: number, duration: number, volume: number, wave: OscillatorType): void {
    if (this.context === null || this.master === null) {
      return;
    }

    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();

    oscillator.type = wave;
    oscillator.frequency.value = 440 * 2 ** ((midi - 69) / 12);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(at);
    oscillator.stop(at + duration + 0.05);
  }

  private schedule(): void {
    if (this.context === null) {
      return;
    }

    const music = WISH_MUSIC[this.mood];
    const eighth = 60 / music.bpm / 2;

    while (this.nextAt < this.context.currentTime + LOOKAHEAD_S) {
      const chord = CHORDS[Math.floor(this.step / 8) % CHORDS.length];
      const beat = this.step % 8;

      if (music.pad === true) {
        if (beat === 0) {
          for (const midi of chord) {
            this.note(midi, this.nextAt, eighth * 8.5, music.vol, "sine");
          }
          this.note(chord[0] - 12, this.nextAt, eighth * 8, music.vol * 1.4, "sine");
        }

        if (beat === 2 || beat === 5) {
          this.note(chord[music.pattern[beat]] + 12, this.nextAt, eighth * 3, music.vol * 1.3, "sine");
        }
      } else {
        this.note(chord[music.pattern[beat]] + music.up, this.nextAt, music.up > 0 ? 1.1 : eighth * 1.6, music.vol, music.wave);

        if (beat === 0 || beat === 4) {
          this.note(chord[0] - 12, this.nextAt, eighth * 3.5, music.vol * 1.2, "sine");
        }
      }

      this.nextAt += eighth;
      this.step += 1;
    }
  }
}
