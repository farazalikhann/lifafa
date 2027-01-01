"use client";

import type { CSSProperties, ReactElement } from "react";
import MusicToggle from "@/components/card/MusicToggle";
import WeatherPanel from "@/components/card/WeatherPanel";
import ContactSection from "@/components/card/sections/ContactSection";
import CustomSection from "@/components/card/sections/CustomSection";
import { useCardStill } from "@/hooks/useCardStill";
import { BelowFirstScreenContext } from "@/hooks/useCoverOpen";
import { cardLanguage } from "@/lib/cardLanguage";
import { hasCustomContent } from "@/lib/cardSections";
import { storyPhotoAt } from "@/lib/cardStoryPhotos";
import { effectiveTheme } from "@/lib/cardTheme";
import { hasContacts } from "@/lib/contacts";
import LakesideBlushClosing from "@/templates/lakeside-blush/Closing";
import LakesideBlushCountdown from "@/templates/lakeside-blush/Countdown";
import LakesideBlushDate from "@/templates/lakeside-blush/DateReveal";
import LakesideBlushFunctions from "@/templates/lakeside-blush/Functions";
import LakesideBlushHero from "@/templates/lakeside-blush/Hero";
import LakesideBlushInvitation from "@/templates/lakeside-blush/Invitation";
import LakesideBlushPetals from "@/templates/lakeside-blush/Petals";
import styles from "@/templates/lakeside-blush/blush.module.css";
import { blushFonts } from "@/templates/lakeside-blush/shared";
import LakesideBlushVenue from "@/templates/lakeside-blush/Venue";
import type { TemplateCardProps } from "@/templates/types";
import type { CardSectionId } from "@/types/card";
import type { CardBlock } from "@/types/customSection";

/* The editor's preview frame, where a caller names no height of its own. */
const FRAME_HEIGHT = 620;
/* The inset of the shared sections still drawn here (contacts, a host's own section). */
const PAD = 40;

/* This card's own running order. A host cannot reorder the built-in sections. */
const ORDER: readonly CardSectionId[] = ["cover", "details", "countdown", "timeline", "venue", "contact"];

/**
 * The card's blocks in this card's order. A host's own section keeps its
 * place after the built-in one it followed; the note is with the first screen
 * here, so a section that followed it follows that.
 */
function inOrder(blocks: readonly CardBlock[]): readonly CardBlock[] {
  let after = 0;
  const ranked: { block: CardBlock; rank: number }[] = [];

  for (const block of blocks) {
    if (block.kind === "custom") {
      ranked.push({ block, rank: after + 0.5 });
      continue;
    }

    after = Math.max(0, ORDER.indexOf(block.id));

    if (block.enabled && ORDER.includes(block.id)) {
      ranked.push({ block, rank: after });
    }
  }

  return ranked.sort((a, b) => a.rank - b.rank).map((entry) => entry.block);
}

/**
 * Lakeside Blush's card: an engagement in ivory, blush and sage. The couple
 * on a terrace over a lake, the invitation pressed into paper, the date under
 * a band of blush satin to slide away, the countdown, the functions, and the
 * way there, with lilies and roses at the corners of all of it.
 *
 *   cover, message   the scene (Hero), the invitation (Invitation)
 *   details          the date             timeline   the functions
 *   countdown        the four rings       venue      the venue
 *                                         contact    the shared section
 *
 * The reply form and the ending are the page's, after the card: RsvpFrame.tsx
 * and Closing.tsx.
 */
export default function LakesideBlushCard(props: TemplateCardProps): ReactElement {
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
  const fonts = blushFonts(config.style.fontPairId);
  const band = sizing === "viewport" ? "100svh" : `${frameHeight}px`;
  const musicUrl = config.musicUrl ?? null;
  const pagewide = ground === "page";
  const showMessage = config.blocks.some(
    (block) => block.kind === "builtin" && block.id === "message" && block.enabled,
  );

  const draw = (block: CardBlock): ReactElement | null => {
    if (block.kind === "custom") {
      return hasCustomContent(block.section) ? (
        <CustomSection section={block.section} theme={cardTheme} minHeight="0px" pad={PAD} dialNumbers />
      ) : null;
    }

    switch (block.id) {
      case "cover":
        return (
          <>
            <LakesideBlushHero draft={draft} config={config} language={language} fonts={fonts} />
            <LakesideBlushInvitation draft={draft} config={config} language={language} fonts={fonts} showMessage={showMessage} />
          </>
        );
      case "details":
        return (
          <LakesideBlushDate
            draft={draft}
            language={language}
            occasionId={config.occasionId}
            invite={invite}
            theme={cardTheme}
            fonts={fonts}
          />
        );
      case "countdown":
        return <LakesideBlushCountdown draft={draft} language={language} fonts={fonts} />;
      case "timeline":
        return <LakesideBlushFunctions draft={draft} language={language} fonts={fonts} />;
      case "venue":
        return <LakesideBlushVenue draft={draft} language={language} fonts={fonts} own={storyPhotoAt(config, "venue")} />;
      case "contact":
        return hasContacts(draft) ? (
          <ContactSection draft={draft} theme={cardTheme} minHeight="0px" pad={PAD} language={language} />
        ) : null;
      default:
        return null;
    }
  };

  return (
    <div
      lang={language}
      className={`${styles.root} relative ${pagewide ? "" : "isolate"}`}
      style={{ color: cardTheme.textPrimary, "--lb-band": band } as CSSProperties}
    >
      <div aria-hidden="true" className={`${styles.ground} ${pagewide ? styles.groundFixed : styles.groundPinned}`} />

      <LakesideBlushPetals pagewide={pagewide} band={band} />

      {/* The music button, top right, for the whole length of the card: the card's own, with its own player. */}
      {musicUrl !== null ? (
        <div className="pointer-events-none sticky top-3 z-20 mx-auto h-0 w-full max-w-[26rem]">
          <MusicToggle
            musicUrl={musicUrl}
            accent={cardTheme.accent}
            surface={cardTheme.surface}
            language={language}
            steady
          />
        </div>
      ) : null}

      {/* The reading column, under the name the printed copy looks for. */}
      <div className={`lifafa-card-content relative ${still ? "z-10" : ""} ${styles.column}`}>
        {inOrder(config.blocks).map((block) => {
          const key = block.kind === "custom" ? block.section.id : block.id;

          return (
            <div key={key} data-lb-block={block.kind === "custom" ? "custom" : block.id}>
              <BelowFirstScreenContext value={key !== "cover"}>{draw(block)}</BelowFirstScreenContext>
            </div>
          );
        })}
      </div>

      {weather !== null ? (
        <WeatherPanel weather={weather} themeId={weatherTheme} theme={cardTheme} draft={draft} language={language} />
      ) : null}

      {closingNote === "card" ? <LakesideBlushClosing draft={draft} config={config} /> : null}
    </div>
  );
}
