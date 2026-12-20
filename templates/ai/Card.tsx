"use client";

import type { ReactElement } from "react";
import MusicToggle from "@/components/card/MusicToggle";
import WeatherPanel from "@/components/card/WeatherPanel";
import CustomSection from "@/components/card/sections/CustomSection";
import { useCardStill } from "@/hooks/useCardStill";
import { BelowFirstScreenContext } from "@/hooks/useCoverOpen";
import { cardLanguage } from "@/lib/cardLanguage";
import { familyBlocks, hasCountdown, hasCustomContent, hasTimeline } from "@/lib/cardSections";
import { effectiveTheme } from "@/lib/cardTheme";
import { hasContacts } from "@/lib/contacts";
import styles from "@/templates/ai/ai.module.css";
import AiClosing from "@/templates/ai/Closing";
import { aiDesign } from "@/templates/ai/designs";
import AiHero from "@/templates/ai/Hero";
import {
  AiContacts,
  AiCountdown,
  AiFamilies,
  AiFunctions,
  AiSaveTheDate,
  AiVenue,
} from "@/templates/ai/Sections";
import { aiFonts, aiVars } from "@/templates/ai/shared";
import type { TemplateCardProps } from "@/templates/types";
import type { CardSectionId } from "@/types/card";
import type { CardBlock } from "@/types/customSection";

/* The editor's preview frame, where a caller names no height of its own. */
const FRAME_HEIGHT = 620;
/* The inset of the shared section still drawn here (a host's own). */
const PAD = 40;

/* This card's own running order. The note is part of the families' section. */
const ORDER: readonly CardSectionId[] = ["cover", "family", "details", "countdown", "timeline", "venue", "contact"];

type Piece =
  | { key: string; kind: CardSectionId }
  | { key: string; kind: "custom"; block: CardBlock };

/** The card's pieces in this card's order, a host's own section after the built-in one it followed. */
function piecesOf(blocks: readonly CardBlock[]): readonly Piece[] {
  let after = 0;
  const ranked: { piece: Piece; rank: number }[] = [];

  for (const block of blocks) {
    if (block.kind === "custom") {
      ranked.push({ piece: { key: block.section.id, kind: "custom", block }, rank: after + 0.5 });
      continue;
    }

    const id: CardSectionId = block.id === "message" ? "family" : block.id;
    after = Math.max(0, ORDER.indexOf(id));

    if (block.enabled && !ranked.some((entry) => entry.piece.key === id)) {
      ranked.push({ piece: { key: id, kind: id }, rank: after });
    }
  }

  return ranked.sort((a, b) => a.rank - b.rank).map((entry) => entry.piece);
}

/**
 * The AI Collection's card: the design's art with the names on it, then the
 * families, the date, the countdown, the functions, the venue and who to
 * ring, on the art's own centre colour and a shade off it by turns.
 *
 * ONE CARD FOR EVERY DESIGN. What is different between them is an entry in
 * designs.ts, read by the card's templateId. Plainer than the other
 * collections on purpose: one picture, no photographs, nothing floating, and
 * the design's own music.
 *
 * WHICH SECTIONS ARE THE CARD'S, THE ORDER IS THIS TEMPLATE'S: each of
 * `config.blocks` that is switched on and has something to say. The reply
 * form and the closing are the page's, after the card: RsvpFrame.tsx and
 * Closing.tsx.
 */
export default function AiCard(props: TemplateCardProps): ReactElement {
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
  const fonts = aiFonts(config.style.fontPairId);
  const design = aiDesign(config.templateId);
  const musicUrl = config.musicUrl ?? null;
  const shared = { draft, language, fonts };
  const isOn = (id: CardSectionId): boolean =>
    config.blocks.some((block) => block.kind === "builtin" && block.id === id && block.enabled);
  const showFamily = isOn("family") && familyBlocks(draft).length > 0;
  const showMessage = isOn("message") && draft.message.trim().length > 0;

  /* Null for a section with nothing to say, so the bands alternate over what is there. */
  const draw = (piece: Piece): ReactElement | null => {
    switch (piece.kind) {
      case "custom":
        return piece.block.kind === "custom" && hasCustomContent(piece.block.section) ? (
          <CustomSection section={piece.block.section} theme={cardTheme} minHeight="0px" pad={PAD} dialNumbers />
        ) : null;
      case "family":
        return showFamily || showMessage ? (
          <AiFamilies {...shared} showFamily={showFamily} showMessage={showMessage} />
        ) : null;
      case "details":
        return hasCountdown(draft) ? (
          <AiSaveTheDate {...shared} occasionId={config.occasionId} invite={invite} theme={cardTheme} />
        ) : null;
      case "countdown":
        return hasCountdown(draft) ? <AiCountdown {...shared} /> : null;
      case "timeline":
        return hasTimeline(draft) ? <AiFunctions {...shared} /> : null;
      case "venue":
        return draft.venueName.trim().length > 0 || draft.venueAddress.trim().length > 0 ? (
          <AiVenue {...shared} />
        ) : null;
      case "contact":
        return hasContacts(draft) ? <AiContacts {...shared} /> : null;
      default:
        return null;
    }
  };

  const pieces = piecesOf(config.blocks);
  const below = pieces
    .map((piece) => ({ key: piece.key, section: draw(piece) }))
    .filter((piece) => piece.section !== null);

  return (
    <div
      lang={language}
      className={`${styles.root} relative ${ground === "page" ? "" : "isolate"}`}
      style={aiVars(design)}
    >
      {/* The music button, top right, for the whole length of the card. */}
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

      {/* Under the name the printed copy looks for (PrintDocument). */}
      <div className="lifafa-card-content relative">
        {pieces.some((piece) => piece.kind === "cover") ? (
          <AiHero
            design={design}
            draft={draft}
            occasionId={config.occasionId}
            language={language}
            fonts={fonts}
            height={sizing === "viewport" ? "100svh" : `${frameHeight}px`}
          />
        ) : null}
        <BelowFirstScreenContext value={true}>
          {below.map((piece, index) => (
            /* Every other one a shade off, starting under the art. Plain on paper. */
            <div key={piece.key} className={`${styles.band} ${index % 2 === 0 && !still ? styles.bandPanel : ""}`}>
              {piece.section}
            </div>
          ))}
        </BelowFirstScreenContext>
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

      {/* The end of the card where nothing follows it; on the guest's page it follows the reply form. */}
      {closingNote === "card" ? <AiClosing draft={draft} config={config} /> : null}
    </div>
  );
}
