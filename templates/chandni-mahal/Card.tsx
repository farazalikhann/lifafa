"use client";

import type { CSSProperties, ReactElement } from "react";
import MusicToggle from "@/components/card/MusicToggle";
import { ScratchRevealProvider } from "@/components/card/ScratchReveal";
import WeatherPanel from "@/components/card/WeatherPanel";
import ContactSection from "@/components/card/sections/ContactSection";
import CustomSection from "@/components/card/sections/CustomSection";
import { cardLanguage } from "@/lib/cardLanguage";
import { hasCountdown, hasCustomContent } from "@/lib/cardSections";
import { effectiveTheme } from "@/lib/cardTheme";
import { hasContacts } from "@/lib/contacts";
import ChandniMahalArches from "@/templates/chandni-mahal/Arches";
import ChandniMahalClosing from "@/templates/chandni-mahal/Closing";
import ChandniMahalDateLantern from "@/templates/chandni-mahal/DateLantern";
import ChandniMahalDressCode from "@/templates/chandni-mahal/DressCode";
import ChandniMahalHero from "@/templates/chandni-mahal/Hero";
import ChandniMahalMessage, { ChandniMahalFamilies } from "@/templates/chandni-mahal/Message";
import ChandniMahalSparkles from "@/templates/chandni-mahal/Sparkles";
import ChandniMahalVenue from "@/templates/chandni-mahal/Venue";
import styles from "@/templates/chandni-mahal/chandni.module.css";
import { dressCodeOf, familyLines, hasSection } from "@/templates/chandni-mahal/sections";
import { chandniFonts } from "@/templates/chandni-mahal/shared";
import { useLater } from "@/templates/chandni-mahal/useLater";
import type { TemplateCardProps } from "@/templates/types";
import type { CardBlock } from "@/types/customSection";

/* The editor's preview frame, where a caller names no height of its own. */
const FRAME_HEIGHT = 620;
/* The inset of the shared sections still drawn here (contacts, a host's own section). */
const PAD = 40;

/*
  This card's own running order: the date straight after the gates, then the
  note, the families, the venue and the functions. A host cannot reorder the
  built-in sections (DEFAULT_SECTION_ORDER in lib/cardSections.ts), so this
  changes only where they fall on this template.
*/
const ORDER: readonly string[] = ["cover", "details", "message", "family", "venue", "timeline", "countdown", "contact"];

/* The dress code, wherever the host put their section: straight after the arches. */
const DRESS_RANK = ORDER.indexOf("timeline") + 0.75;

/**
 * The card's blocks in this card's order. A host's own section keeps its
 * place after the built-in one it followed, except the dress code, which
 * follows the functions; anything this order does not name keeps its place
 * at the end, in the order it came.
 */
function inOrder(blocks: readonly CardBlock[], dress: CardBlock | null): readonly CardBlock[] {
  let after = -1;

  return blocks
    .map((block, index) => {
      if (block.kind !== "custom") {
        const rank = ORDER.indexOf(block.id);
        after = rank === -1 ? ORDER.length : rank;
      }

      const rank = block === dress ? DRESS_RANK : block.kind === "custom" ? after + 0.5 : after;

      return { block, index, rank };
    })
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((entry) => entry.block);
}

/**
 * Chandni Mahal's card: the open palace gates the cover's film ends on,
 * then each section on the night (midnight, a faint velvet tile flecked
 * with gold), a thin gold hairline between one and the next, and a few faint
 * sparkles drifting up behind them.
 *
 * WHICH SECTIONS ARE THE CARD'S, THE ORDER IS THIS TEMPLATE'S: each of
 * `config.blocks` that is switched on, in the order of ORDER above, drawn by
 * the section that has taken its place here:
 *
 *   cover       the open gates (Hero)              venue      the lake palace band
 *   details     the date on a sky lantern          timeline   the corridor of arches
 *   message     the note in the jharokha           contact    the shared section
 *   family      the two families                   (dress code) the gold panel, after the arches
 *   countdown   "N days to go", under the date     (a host's own section) the shared one
 *
 * Every word is the host's, from the event's own fields; a section with
 * nothing to say is left out. There is no field for a dress code: a host's
 * own section headed "Dress code" (or "Attire", "पहनावा") is drawn as the
 * panel (dressCodeOf), and a card without one has no panel.
 *
 * NOTHING BELOW THE GATES IS ASKED FOR BEFORE THE COVER OPENS: every picture
 * under the hero, and the night tile itself, waits for the cover to let the
 * card go (useLater, `.artLater`), and is then fetched lazily.
 *
 * The reply (on candle-lit steps) and the closing are the page's, after the
 * card: RsvpFrame.tsx and Closing.tsx.
 *
 * Takes exactly what CardCanvas takes (see TemplateCardProps), because the
 * same callers place it.
 */
export default function ChandniMahalCard(props: TemplateCardProps): ReactElement {
  const {
    draft,
    theme,
    config,
    sizing,
    invite,
    weather = null,
    weatherTheme = null,
    fluid = false,
    ground = "card",
    closingNote,
    frameHeight = FRAME_HEIGHT,
  } = props;

  const language = cardLanguage(config.language);
  const later = useLater();
  const cardTheme = effectiveTheme(theme, config.style);
  const fonts = chandniFonts(config.style.fontPairId);
  const { occasionId } = config;

  /* Less a live demo's bar on a phone (components/invite/DemoCreateBar.tsx); 0 everywhere else. */
  const screen = sizing === "viewport" ? "calc(100svh - var(--lifafa-foot-h, 0px))" : `${frameHeight}px`;
  const band = sizing === "viewport" ? "100dvh" : `${frameHeight}px`;
  /*
    The first screen, under a strip pinned over the top (a sample's, or a
    host's own preview of a card not paid for: --lifafa-preview-h, which the
    card starts below), so the gates are drawn whole in the room left, just as
    the cover draws them, and the date on the threshold stays clear of the
    preview's watermark. Nothing is pinned over a guest's card: there it is
    the whole screen.
  */
  const heroScreen =
    sizing === "viewport" ? "calc(100svh - var(--lifafa-foot-h, 0px) - var(--lifafa-preview-h, 0px))" : screen;
  const heroBand = sizing === "viewport" ? "calc(100dvh - var(--lifafa-preview-h, 0px))" : band;
  const musicUrl = config.musicUrl ?? null;
  const pagewide = ground === "page";
  const scratchKey = invite.url === null ? null : invite.code;
  const dressSection = dressCodeOf(config.blocks);
  const dressBlock =
    dressSection === null
      ? null
      : (config.blocks.find((block) => block.kind === "custom" && block.section === dressSection) ?? null);
  const countdownOn =
    config.blocks.some((block) => block.kind !== "custom" && block.id === "countdown" && block.enabled) &&
    hasCountdown(draft);

  const section = (block: CardBlock): ReactElement | null => {
    if (block.kind === "custom") {
      if (block === dressBlock && dressSection !== null) {
        return <ChandniMahalDressCode section={dressSection} language={language} fonts={fonts} />;
      }

      return hasCustomContent(block.section) ? (
        <CustomSection section={block.section} theme={cardTheme} minHeight="0px" pad={PAD} />
      ) : null;
    }

    if (!block.enabled || !hasSection(block.id, draft, config, language)) {
      return null;
    }

    switch (block.id) {
      case "cover":
        return (
          <ChandniMahalHero
            draft={draft}
            config={config}
            language={language}
            minHeight={heroScreen}
            band={heroBand}
            fonts={fonts}
          />
        );
      case "details":
        return (
          <ChandniMahalDateLantern
            draft={draft}
            language={language}
            occasionId={occasionId}
            invite={invite}
            theme={cardTheme}
            fonts={fonts}
            countdown={countdownOn}
          />
        );
      case "message":
        return <ChandniMahalMessage draft={draft} config={config} language={language} fonts={fonts} />;
      case "family":
        return <ChandniMahalFamilies lines={familyLines(draft)} language={language} fonts={fonts} />;
      case "venue":
        return <ChandniMahalVenue draft={draft} language={language} fonts={fonts} />;
      case "timeline":
        return <ChandniMahalArches draft={draft} language={language} fonts={fonts} />;
      case "countdown":
        return null;
      case "contact":
        return hasContacts(draft) ? (
          <ContactSection draft={draft} theme={cardTheme} minHeight="0px" pad={PAD} language={language} />
        ) : null;
    }
  };

  return (
    <ScratchRevealProvider persistKey={scratchKey} concealed="none">
      <div
        lang={language}
        className={`${styles.root} ${later ? "" : styles.artLater} relative ${pagewide ? "" : "isolate"}`}
        style={{ color: cardTheme.textPrimary }}
      >
        <div
          aria-hidden="true"
          className={`${styles.ground} ${pagewide ? styles.groundFixed : styles.groundPinned}`}
          style={pagewide ? undefined : ({ "--cm-band": band } as CSSProperties)}
        />

        <ChandniMahalSparkles pagewide={pagewide} band={band} />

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

        {/* The reading column, under the name the printed copy looks for. */}
        <div className={`lifafa-card-content relative z-10 ${fluid ? styles.fluid : ""}`}>
          {inOrder(config.blocks, dressBlock).map((block) => {
            const drawn = section(block);

            return drawn === null ? null : (
              <div
                key={block.kind === "custom" ? block.section.id : block.id}
                data-cm-block={block === dressBlock ? "dress" : block.kind === "custom" ? "custom" : block.id}
                className={styles.block}
              >
                {drawn}
              </div>
            );
          })}
        </div>

        {weather !== null ? (
          <WeatherPanel weather={weather} themeId={weatherTheme} theme={cardTheme} draft={draft} language={language} />
        ) : null}

        {/* The closing words end the card where nothing follows it; on the guest's page they follow the reply form. */}
        {closingNote === "card" ? <ChandniMahalClosing draft={draft} config={config} /> : null}
      </div>
    </ScratchRevealProvider>
  );
}
