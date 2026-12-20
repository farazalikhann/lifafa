"use client";

import type { ReactElement } from "react";
import WhatsAppLink, { WhatsAppIcon } from "@/components/legal/WhatsAppLink";
import { PREVIEW_SECONDS, useTrackPreview } from "@/hooks/useTrackPreview";
import {
  availableBgmTracks,
  playableTrack,
  type BgmChoice,
  type BgmTrack,
} from "@/lib/bgm";
import { WHATSAPP_MUSIC_URL } from "@/lib/site";

/* As CustomizeStep's options. */
const OPTION =
  "flex min-h-14 min-w-0 items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lifafa-marigold)]";
const OPTION_ON = "border-[var(--lifafa-marigold)] bg-[var(--lifafa-ink-raised)]";
const OPTION_OFF =
  "border-[var(--lifafa-hairline)] hover:border-[var(--lifafa-marigold)]/60";
const PLAY =
  "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-[var(--lifafa-hairline)] px-3.5 text-sm font-medium text-[var(--lifafa-cream)] transition-colors duration-150 hover:border-[var(--lifafa-marigold)]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lifafa-marigold)]";
/* A secondary button, outlined like the options above it, WhatsApp's mark in its green as on the payment page's button (#1A9E4F; the mark is decorative, the words say WhatsApp). Wraps on a narrow phone. */
const OWN_SONG =
  "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-[var(--lifafa-hairline)] px-4 py-2 text-center text-[0.875rem] leading-snug font-medium text-[var(--lifafa-cream)] transition-colors duration-150 hover:border-[#1A9E4F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A9E4F]";

type Shown = "design" | "library" | "off" | null;

/** Which of the three is chosen, as the host sees it. */
function shownChoice(bgm: string | undefined, ownSong: boolean): Shown {
  if (bgm === undefined) {
    /* A card made before the library: silent, or its own song, which is none of the three. */
    return ownSong ? null : "off";
  }

  return bgm === "design" || bgm === "off" ? bgm : "library";
}

function PreviewButton({
  track,
  playing,
  onToggle,
}: {
  track: BgmTrack;
  playing: boolean;
  onToggle: () => void;
}): ReactElement {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={playing ? `Stop ${track.title}` : `Play ${PREVIEW_SECONDS} seconds of ${track.title}`}
      className={`${PLAY} ${playing ? "border-[var(--lifafa-marigold)]" : ""}`}
    >
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false" fill="currentColor">
        {playing ? <rect x="3.5" y="3.5" width="9" height="9" rx="1.5" /> : <path d="M5 3.2v9.6a.6.6 0 0 0 .9.5l7.6-4.8a.6.6 0 0 0 0-1L5.9 2.7a.6.6 0 0 0-.9.5Z" />}
      </svg>
      {playing ? "Stop" : "Play"}
    </button>
  );
}

/**
 * Step 3's "Background music": the design's music (where a new card starts),
 * a track from the library, or Off. Stored as card_config.bgm; lib/bgm.ts says
 * what a card then plays. Each track can be heard for ten seconds here first.
 *
 * Only the tracks whose files this build has are offered (lib/bgm.ts).
 * CustomizeStep shows this only where there is any music to choose, or the
 * card has a song of its own.
 *
 * Under the choices, "Want your own song? Chat with us on WhatsApp": a chat
 * with Lifafa, the message already typed, for a host who wants a song of
 * their own on the card, which support adds from /admin (lib/admin/cardMusic.ts).
 * Clarity's whatsapp_click, from "music".
 *
 * On an AI Collection design, its own music or Off and neither of those: what
 * the other collections offer more of (`designOnly`).
 */
export default function MusicPicker({
  labelledBy,
  bgm,
  onBgmChange,
  designTrackId,
  ownSong,
  designOnly = false,
}: {
  labelledBy: string;
  bgm: string | undefined;
  onBgmChange: (bgm: BgmChoice) => void;
  /** The design's music (the gallery arrangement's); null for none. */
  designTrackId: string | null;
  /** The card has its own song (card_config.musicUrl), which plays in place of any of these but Off. */
  ownSong: boolean;
  /** Only the design's music and Off: no library and no offer of a song of one's own. */
  designOnly?: boolean;
}): ReactElement {
  const preview = useTrackPreview();
  const library = availableBgmTracks();
  const designTrack = playableTrack(designTrackId);
  const shown = shownChoice(bgm, ownSong);
  const chosenTrack = shown === "library" ? playableTrack(bgm) : null;

  const choose = (next: Exclude<Shown, null>): void => {
    if (next === shown) {
      return;
    }

    preview.stop();

    if (next === "library") {
      /* Starts on the design's own track where it has one, so nothing changes until another is picked. */
      const first = designTrack ?? library[0] ?? null;
      onBgmChange(first === null ? "design" : (first.id as BgmChoice));
      return;
    }

    onBgmChange(next);
  };

  const options: { id: Exclude<Shown, null>; label: string }[] = [
    { id: "design", label: "Design's music" },
    /* Nothing to pick from in a build with no track files (shown then only for a card's own song). */
    ...(library.length > 0 && (!designOnly || shown === "library")
      ? /* Kept on a card that came from another design with a track of its own chosen. */
        [{ id: "library" as const, label: "From the library" }]
      : []),
    { id: "off", label: "Off" },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {ownSong ? (
        <p className="text-xs leading-relaxed text-[var(--lifafa-muted)]">
          This card has its own song. It plays in place of the design&apos;s music or a library track. Off turns it off too.
        </p>
      ) : null}

      <div role="radiogroup" aria-labelledby={labelledBy} className={`grid grid-cols-1 gap-2 ${options.length === 2 ? "min-[400px]:grid-cols-2" : "min-[400px]:grid-cols-3"}`}>
        {options.map((option) => {
          const active = shown === option.id;

          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => choose(option.id)}
              className={`${OPTION} ${active ? OPTION_ON : OPTION_OFF}`}
            >
              <span className="min-w-0 text-[0.9375rem] font-medium text-[var(--lifafa-cream)]">{option.label}</span>
            </button>
          );
        })}
      </div>

      {shown === "design" ? (
        designTrack !== null ? (
          <div className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-[var(--lifafa-hairline)] px-3 py-2.5">
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-[0.9375rem] text-[var(--lifafa-cream)]">{designTrack.title}</span>
              <span className="truncate text-xs text-[var(--lifafa-muted)]">{designTrack.mood}</span>
            </span>
            <PreviewButton
              track={designTrack}
              playing={preview.playing === designTrack.id}
              onToggle={() => preview.toggle(designTrack)}
            />
          </div>
        ) : (
          <p className="text-xs leading-relaxed text-[var(--lifafa-muted)]">
            This design has no music yet, so the card stays silent.{designOnly ? "" : " You can pick a track from the library."}
          </p>
        )
      ) : null}

      {shown === "library" ? (
        <div role="radiogroup" aria-label="Library tracks" className="flex min-w-0 flex-col gap-2">
          {library.map((track) => {
            const active = chosenTrack?.id === track.id;

            return (
              <div key={track.id} className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onBgmChange(track.id as BgmChoice)}
                  className={`${OPTION} flex-1 ${active ? OPTION_ON : OPTION_OFF}`}
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-[0.9375rem] text-[var(--lifafa-cream)]">{track.title}</span>
                    <span className="truncate text-xs text-[var(--lifafa-muted)]">{track.mood}</span>
                  </span>
                </button>
                <PreviewButton
                  track={track}
                  playing={preview.playing === track.id}
                  onToggle={() => preview.toggle(track)}
                />
              </div>
            );
          })}
        </div>
      ) : null}

      {shown === "off" ? (
        <p className="text-xs leading-relaxed text-[var(--lifafa-muted)]">No music on the card.</p>
      ) : null}

      {designOnly ? null : (
        <WhatsAppLink source="music" href={WHATSAPP_MUSIC_URL} className={`${OWN_SONG} mt-1`}>
          <WhatsAppIcon className="h-5 w-5 text-[#1A9E4F]" />
          Want your own song? Chat with us on WhatsApp
        </WhatsAppLink>
      )}
    </div>
  );
}
