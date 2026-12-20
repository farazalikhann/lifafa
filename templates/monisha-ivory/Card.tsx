"use client";

import type { CSSProperties, ReactElement } from "react";
import MusicToggle from "@/components/card/MusicToggle";
import { ScratchRevealProvider } from "@/components/card/ScratchReveal";
import WeatherPanel from "@/components/card/WeatherPanel";
import ContactSection from "@/components/card/sections/ContactSection";
import CustomSection from "@/components/card/sections/CustomSection";
import { useCardStill } from "@/hooks/useCardStill";
import { BelowFirstScreenContext } from "@/hooks/useCoverOpen";
import { cardLanguage } from "@/lib/cardLanguage";
import { hasCustomContent } from "@/lib/cardSections";
import { effectiveTheme } from "@/lib/cardTheme";
import { hasContacts } from "@/lib/contacts";
import { withFirstFunctionName } from "@/lib/firstFunction";
import MonishaIvoryClosing from "@/templates/monisha-ivory/Closing";
import MonishaIvoryCountdown from "@/templates/monisha-ivory/Countdown";
import MonishaIvoryFestivities from "@/templates/monisha-ivory/Festivities";
import MonishaIvoryHero from "@/templates/monisha-ivory/Hero";
import styles from "@/templates/monisha-ivory/ivory.module.css";
import MonishaIvoryPetals from "@/templates/monisha-ivory/Petals";
import MonishaIvorySaveDate from "@/templates/monisha-ivory/SaveDate";
import { ivoryFonts } from "@/templates/monisha-ivory/shared";
import MonishaIvoryStory from "@/templates/monisha-ivory/Story";
import MonishaIvoryVenue from "@/templates/monisha-ivory/Venue";
import type { TemplateCardProps } from "@/templates/types";
import type { CardSectionId } from "@/types/card";
import type { CardBlock } from "@/types/customSection";

/* The editor's preview frame, where a caller names no height of its own. */
const FRAME_HEIGHT = 620;
/* The inset of the shared sections still drawn here (contacts, a host's own section). */
const PAD = 40;

/* This card's own running order. A host cannot reorder the built-in sections. */
const ORDER: readonly CardSectionId[] = ["cover", "details", "countdown", "timeline", "venue", "contact"];
/* The photographs go after the functions and any section of the host's that followed them, before the venue. */
const STORY_RANK = 3.8;

/** One thing down the card: a block of the host's, or the photographs, which are not a block. */
type Piece =
  | { key: string; kind: CardSectionId | "story" }
  | { key: string; kind: "custom"; block: CardBlock };

/**
 * The card's pieces in this card's order. A host's own section keeps its
 * place after the built-in one it followed. The families and the note are on
 * the first screen here, so a section that followed either follows that.
 */
function piecesOf(blocks: readonly CardBlock[]): readonly Piece[] {
  let after = 0;
  const ranked: { piece: Piece; rank: number }[] = [
    { piece: { key: "story", kind: "story" }, rank: STORY_RANK },
  ];

  for (const block of blocks) {
    if (block.kind === "custom") {
      ranked.push({ piece: { key: block.section.id, kind: "custom", block }, rank: after + 0.5 });
      continue;
    }

    after = Math.max(0, ORDER.indexOf(block.id));

    if (block.enabled && ORDER.includes(block.id)) {
      ranked.push({ piece: { key: block.id, kind: block.id }, rank: after });
    }
  }

  return ranked.sort((a, b) => a.rank - b.rank).map((entry) => entry.piece);
}

/**
 * Monisha Ivory's card: an ivory arch with the two families, then the date on
 * a scroll to pull down, the countdown, the functions and the photographs to
 * swipe, and the way there, on cream paper with rose petals falling behind
 * the words.
 *
 * WHICH SECTIONS ARE THE CARD'S, THE ORDER IS THIS TEMPLATE'S. Each of
 * `config.blocks` that is switched on, drawn by what has taken its place:
 *
 *   cover, family, message   the arch (Hero)     timeline   the functions
 *   details                  Save the date       venue      How to reach
 *   countdown                the tiles, the calendar and the ticker
 *   contact                  the shared section, after the venue
 *
 * Every word is the host's, from the event's own fields; a section with
 * nothing to say is left out. The photographs are the card's own extra
 * (CardConfig.storyPhotos), after the functions.
 *
 * The reply form and the closing lotus are the page's, after the card:
 * RsvpFrame.tsx and Closing.tsx.
 */
export default function MonishaIvoryCard(props: TemplateCardProps): ReactElement {
  const {
    draft,
    theme,
    config,
    sizing,
    invite,
    weather = null,
    weatherTheme = null,
    ground = "card",
    closingNote,
    frameHeight = FRAME_HEIGHT,
  } = props;

  const still = useCardStill();
  const language = cardLanguage(config.language);
  const cardTheme = effectiveTheme(theme, config.style);
  const fonts = ivoryFonts(config.style.fontPairId);
  const band = sizing === "viewport" ? "100dvh" : `${frameHeight}px`;
  const musicUrl = config.musicUrl ?? null;
  /* For the calendar entry and the list of functions alone. */
  const functionDraft = withFirstFunctionName(draft, config);
  const pagewide = ground === "page";
  const scratchKey = invite.url === null ? null : invite.code;
  const isOn = (id: CardSectionId): boolean =>
    config.blocks.some((block) => block.kind === "builtin" && block.id === id && block.enabled);

  const draw = (piece: Piece): ReactElement | null => {
    switch (piece.kind) {
      case "custom":
        return piece.block.kind === "custom" && hasCustomContent(piece.block.section) ? (
          <CustomSection section={piece.block.section} theme={cardTheme} minHeight="0px" pad={PAD} dialNumbers />
        ) : null;
      case "cover":
        return (
          <MonishaIvoryHero
            draft={draft}
            config={config}
            language={language}
            fonts={fonts}
            showFamily={isOn("family")}
            showMessage={isOn("message")}
          />
        );
      case "details":
        return <MonishaIvorySaveDate draft={draft} language={language} fonts={fonts} />;
      case "countdown":
        return (
          <MonishaIvoryCountdown
            draft={functionDraft}
            language={language}
            occasionId={config.occasionId}
            invite={invite}
            theme={cardTheme}
            fonts={fonts}
          />
        );
      case "timeline":
        return <MonishaIvoryFestivities draft={functionDraft} language={language} fonts={fonts} />;
      case "story":
        /* Not on paper, where each sheet is this card again with one section on it. */
        return still ? null : <MonishaIvoryStory config={config} language={language} fonts={fonts} />;
      case "venue":
        return <MonishaIvoryVenue draft={draft} language={language} fonts={fonts} />;
      case "contact":
        return hasContacts(draft) ? (
          <ContactSection draft={draft} theme={cardTheme} minHeight="0px" pad={PAD} language={language} />
        ) : null;
      default:
        return null;
    }
  };

  return (
    <ScratchRevealProvider persistKey={scratchKey} concealed="none">
      <div
        lang={language}
        className={`${styles.root} relative ${pagewide ? "" : "isolate"}`}
        style={{ color: cardTheme.textPrimary }}
      >
        <div
          aria-hidden="true"
          className={`${styles.ground} ${pagewide ? styles.groundFixed : styles.groundPinned}`}
          style={pagewide ? undefined : ({ "--mi-band": band } as CSSProperties)}
        />

        <MonishaIvoryPetals pagewide={pagewide} band={band} />

        {/* The music button, top right, for the whole length of the card: the card's own, with its own player. */}
        {musicUrl !== null ? (
          <div className="pointer-events-none sticky top-3 z-20 mx-auto h-0 w-full max-w-[26rem]">
            <MusicToggle
              musicUrl={musicUrl}
              accent={cardTheme.accent}
              surface={cardTheme.surface}
              language={language}
            />
          </div>
        ) : null}

        {/*
          The reading column, under the name the printed copy looks for. No
          z-index here, unlike the other cards: the arch's paper has to lie
          behind the petals and its words in front of them, so the column must
          not be a stacking context of its own. On paper, where there are no
          petals, it has the one the sheets are fitted by (PrintDocument).
        */}
        <div className={`lifafa-card-content relative ${still ? "z-10" : ""} ${styles.column}`}>
          {piecesOf(config.blocks).map((piece) => (
            <div key={piece.key} data-mi-block={piece.kind}>
              <BelowFirstScreenContext value={piece.kind !== "cover"}>{draw(piece)}</BelowFirstScreenContext>
            </div>
          ))}
        </div>

        {weather !== null ? (
          <WeatherPanel
            weather={weather}
            themeId={weatherTheme}
            theme={cardTheme}
            draft={draft}
            language={language}
          />
        ) : null}

        {/* The lotus ends the card where nothing follows it; on the guest's page it follows the reply form. */}
        {closingNote === "card" ? <MonishaIvoryClosing draft={draft} config={config} /> : null}
      </div>
    </ScratchRevealProvider>
  );
}
