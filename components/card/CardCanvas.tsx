"use client";

import {
  Fragment,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
  useRef,
} from "react";
import dynamic from "next/dynamic";
import { useCardStill } from "@/hooks/useCardStill";
import { BelowFirstScreenContext, useCoverHold } from "@/hooks/useCoverOpen";
import { CORNER_CLEAR_VARIABLE, useClearOfCorners } from "@/hooks/useClearOfCorners";
import { useFitLines } from "@/hooks/useFitLines";
import { preload } from "react-dom";
import { useOnScreen } from "@/hooks/useOnScreen";
import {
  calligraphyGround,
  calligraphyMask,
  blessingSaidByCalligraphy,
  withOneCalligraphy,
  withoutRetiredCalligraphy,
  type CalligraphyId,
} from "@/lib/calligraphy";
import {
  butterflyStyle,
  flyingKind,
  leavesOn,
  natureKind,
} from "@/lib/butterflies";
import { FIRST_SCREEN_IMAGES, FIRST_SCREEN_MASKS } from "@/lib/cardReady";
import { flowerFrameSrc, isPhotoBorder } from "@/lib/flowerFrame";
import {
  BURST_PIECES,
  petalFlowerType,
  petalStyle,
  petalsBurst,
  petalsFall,
} from "@/lib/petals";
import {
  dividerArt,
  dividerStyleOf,
  scratchFrameOf,
  type FrameArt,
} from "@/lib/cardDecor";
import { coverNameLine, resolveCoverNames } from "@/lib/cardFormat";
import FloralDivider from "@/components/card/FloralDivider";
import NamesHeader from "@/components/card/NamesHeader";
import BorderFrame, {
  borderClearance,
} from "@/components/card/decor/BorderFrame";

import CornerLayer from "@/components/card/decor/CornerLayer";
import NamesFrameScreen from "@/components/card/NamesFrameScreen";
import ThankYouNote from "@/components/invite/ThankYouNote";
import { namesFrameArt, namesFrameOf } from "@/lib/namesFrame";
import TopCorners, {
  topCornersHole,
  topCornersStrength,
} from "@/components/card/decor/TopCorners";
import ScrollFade, {
  scrollFadeDepth,
} from "@/components/card/decor/ScrollFade";
import DecorLayer, {
  CardFlourish,
  MarginDecorLayer,
} from "@/components/card/decor/DecorLayer";
import HangingLayer, {
  hangingDepth,
  hangingIdsFor,
} from "@/components/card/decor/HangingLayer";
import CoverSection from "@/components/card/sections/CoverSection";
import {
  AboveNames,
  CORNER_INSET,
  CornerPieces,
  SideFlag,
  cornerClearance,
} from "@/components/card/decor/SlotOrnaments";
import { resolveSlots, slottedIds, type CornerPair } from "@/lib/ornaments/slots";

import {
  FIRST_SCREEN_ATTRIBUTE,
  FIRST_SCREEN_OPEN,
  INVITED_CUE_HEIGHT,
} from "@/components/invite/InvitedCue";
import type { ScratchConfig } from "@/components/card/ScratchPanel";
import { coupleIllustrationOn, couplePhotosOf, type CouplePhotos } from "@/lib/coupleCard";
import {
  venueArt,
  venueIllustrationOf,
  type VenueArt,
} from "@/lib/venueIllustration";
import {
  dateRevealOf,
  scratchTargetUnder,
  scrollArtFor,
  type ScrollArt,
} from "@/lib/royalScroll";
import { ScratchRevealProvider } from "@/components/card/ScratchReveal";
import { getTraditionPack } from "@/lib/traditionPacks";
import { OPENING_TEXT_ATTRIBUTE } from "@/lib/openingKeepOut";
import {
  SCENE_TONES,
  sceneArtFor,
  sceneDusk,
  sceneGrounding,
  sceneOf,
  sceneToneOf,
} from "@/lib/scene";
import { tearInkColor, tearPaperColor, type TearConfig } from "@/lib/tearReveal";
import {
  ROYAL_TEXTURE_ATTRIBUTE,
  ROYAL_TEXTURE_TILE,
  royalTextureLayer,
  royalTextureOn,
  royalTexturePatternOf,
} from "@/lib/royalTexture";
import {
  hasCountdown,
  hasCustomContent,
  hasFamily,
  hasMessage,
  hasTimeline,
  invitedHeadingOn,
} from "@/lib/cardSections";
import InvitedHeading from "@/components/card/InvitedHeading";
import type { CalendarInvite } from "@/lib/calendar";
import { maxOverlayAlpha, relativeLuminance } from "@/lib/contrast";
import { cardCopy, type CardCopy } from "@/lib/cardLanguage";
import { artWidth, cardPx } from "@/lib/cardScale";
import { effectiveTheme as composeCardTheme } from "@/lib/cardTheme";
import {
  fontFamilyOf,
  getFontPair,
  namesFaceOf,
  pairRoleVar,
} from "@/lib/fontPairs";
import { motifsWithout, type Motif } from "@/lib/motifs";
import type { EventWeather } from "@/types/weather";

import { textRoles, type Theme } from "@/lib/themes";
import type {
  CardAudience,
  CardConfig,
  CardLanguage,
  CardSectionId,
  CardSizing,
  ScratchTarget,
} from "@/types/card";
import type { CardDensity } from "@/types/style";
import { hasContacts } from "@/lib/contacts";
import type { CardBlock } from "@/types/customSection";
import type { EventDraft } from "@/types/event";
import type { OccasionId, TraditionId } from "@/types/occasion";
import type { PackBlessing, TraditionPack } from "@/lib/traditionPacks";
import type { AnyOrnamentId } from "@/types/ornament";
import { cardTopGreeting, cardTopImage } from "@/lib/cardTopImage";

/*
  Everything past the first screen, and the decor that only moves once the
  card is open, each in a chunk of its own rather than in the one the cover
  waits on.

  STILL RENDERED ON THE SERVER, SO THE HTML IS EXACTLY WHAT IT WAS. What changes
  is when each becomes live in the browser. Each sits in a Suspense boundary of
  its own (that is what `loading` asks next/dynamic for, written out at
  each call because Next reads the options at build time), so the page wakes —
  the cover's button, the first screen — without waiting for their code, and
  each of them wakes as its own chunk arrives, long before a guest has opened
  the envelope and scrolled to it. Without the boundary the whole page would
  wait on the slowest of them, which measured slower than one big chunk.

  And a card only downloads the pieces it has: one without butterflies,
  weather, a timeline or music no longer carries the code for them.

  The fallback is nothing, and on the guest page it is never seen: the server's
  HTML stands in until the code arrives. In the editor, which draws the card
  in the browser, a section can take a moment to appear the first time.
*/
const ButterflyLayer = dynamic(
  () => import("@/components/card/decor/ButterflyLayer"),
  { loading: () => null },
);
const PetalLayer = dynamic(
  () => import("@/components/card/decor/PetalLayer"),
  { loading: () => null },
);
const DetailsSection = dynamic(
  () => import("@/components/card/sections/DetailsSection"),
  { loading: () => null },
);
const CountdownSection = dynamic(
  () => import("@/components/card/sections/CountdownSection"),
  { loading: () => null },
);
const VenueSection = dynamic(
  () => import("@/components/card/sections/VenueSection"),
  { loading: () => null },
);
const TimelineSection = dynamic(
  () => import("@/components/card/sections/TimelineSection"),
  { loading: () => null },
);
const FamilySection = dynamic(
  () => import("@/components/card/sections/FamilySection"),
  { loading: () => null },
);
const ContactSection = dynamic(
  () => import("@/components/card/sections/ContactSection"),
);
const MessageSection = dynamic(
  () => import("@/components/card/sections/MessageSection"),
  { loading: () => null },
);
const CustomSection = dynamic(
  () => import("@/components/card/sections/CustomSection"),
  { loading: () => null },
);
const SaveTheDate = dynamic(
  () => import("@/components/card/SaveTheDate"),
  { loading: () => null },
);
const WeatherPanel = dynamic(
  () => import("@/components/card/WeatherPanel"),
  { loading: () => null },
);
const SceneScreen = dynamic(
  () => import("@/components/card/SceneScreen"),
  { loading: () => null },
);
const MusicToggle = dynamic(
  () => import("@/components/card/MusicToggle"),
  { loading: () => null },
);

/**
 * The most opaque any decor shape is ever authored to be, and so the highest
 * alpha worth testing for contrast. Mirrors OPACITY_AT_SMALLEST in DecorLayer.
 */
const DECOR_CEILING = 0.22;

/**
 * The mosque arch's inset from the cover's edges when no border is drawn, in px.
 *
 * Exactly what `inset-x-4 top-5` used to say in Tailwind. Moved into numbers
 * because the border frame can push it further in, and a value that is
 * sometimes a class and sometimes a style is a value with two sources of truth.
 */
/** The widest a frame round the names is drawn, in card px: seven tenths of the card. */
const FRAME_WIDTH = 290;

const ARCH_INSET_X = 16;
const ARCH_INSET_TOP = 20;

/**
 * The top padding every section already carries, in px — its `py-10`.
 *
 * The least any section insets its content by. The ornaments and a border's
 * top clearance can only ever raise it — see `sectionPad` and `firstScreenPad`.
 */
const SECTION_TOP_PAD = 40;

/**
 * The side padding every section already carries, in px — its `px-7`.
 *
 * The horizontal twin of the constant above, and it earns its place for the
 * photographic borders alone. The five drawn frames keep to a band no wider
 * than this, so every one of them subtracts to zero and nothing about the card
 * moves; a flower frame paints opaque petals 40 to 55px in, down the full
 * height of the screen, and without this the names would be read through them.
 */
const SECTION_SIDE_PAD = 28;

/**
 * How much shorter than the screen the card's first screen is, in px.
 *
 * The guest page pins its scroll cue to the foot of the screen (see
 * InvitedCue), and the first screen stops short of it by the cue's height and
 * a little over, so the divider that opens the next section shows between the
 * content and the cue. A first screen that filled the phone exactly looked
 * finished: a Bismillah, a greeting and a dua, centred and complete, with no
 * sign that anything was under them.
 *
 * It also does what a lift band used to: centred in the shorter box, the
 * group's middle sits a little above the middle of the phone, which is where
 * the eye takes the middle of a page to be. And it holds under a cover arch,
 * which the old lift could not: the arch spans the box, so a shorter box
 * brings the dome down with the names rather than lifting them into it.
 */
const FIRST_SCREEN_PEEK = INVITED_CUE_HEIGHT + 36;

/**
 * Air between the divider under the first screen and the cue, in px: what is
 * left of the peek above once the small rule (25px at its tallest, the
 * arabesque band) is in it.
 */
const FIRST_SCREEN_AIR = 11;

/**
 * The room a garland needs under the first screen, where the divider there is
 * one: its own height and the same air. A garland is four fifths of the card
 * wide (FloralDivider) and the card is the screen wide on a phone, so its
 * height is a share of the screen's width; capped where the card stops
 * growing, so a desktop window does not ask for a garland a metre tall.
 */
function garlandRoom(art: { width: number; height: number }): string {
  return `calc(min(100vw, 480px) * ${((0.8 * art.height) / art.width).toFixed(4)} + ${FIRST_SCREEN_AIR}px)`;
}

/**
 * Under the opening on the first screen, the least room left before the
 * divider, in px. Small, because the peek above is what keeps it off the cue;
 * the opening's own inset at the foot was a screen's worth of symmetry that a
 * first screen with a cue under it no longer wants.
 */
const FIRST_SCREEN_FOOT = 8;

/** The pack divider's longer side, in px at the card's 420px design width. */
const DIVIDER_SIZE = 168;

/** The most lines the sacred line is set in, and the smallest it is set to keep to them, in px. */
const SACRED_LINE_MAX_LINES = 4;
const SACRED_LINE_FLOOR = 15;

/** The most of the screen's height the calligraphy on the opening may take. */
const CALLIGRAPHY_MAX_HEIGHT = 0.22;

/** The most of the screen's height the painted scene on the opening may take. */
const SCENE_MAX_HEIGHT = 0.78;

/**
 * Where the opening's words start when it carries a scene, in card px: this
 * far under the foot of whatever is across the top of the card (the garland,
 * the hanging lights). And where they start on a card with nothing across
 * its top, as a share of the screen's height.
 */
const OPENING_UNDER_DECOR = 32;
const OPENING_FROM_TOP = 0.1;

/** How far under the end of the scene the first thing on the names' screen starts, in card px. */
const NAMES_UNDER_SCENE = 48;

/**
 * The sacred line on a card's opening screen: the shlok, the dua, the verse
 * or the shabad, in its own script, or nothing at all.
 *
 * ITS OWN SCRIPT ONLY. The reading and the meaning are not drawn: the
 * opening is the heading, the calligraphy and this line, on every tradition's
 * card. The host still sees both in the editor's list, where they are how the
 * line is chosen. Where a line is quoted, what it is from is set under it,
 * small and quiet (chapter and verse, or the Ang): part of the line, not a
 * fourth thing on the screen, and not counted among its lines.
 *
 * AT MOST FOUR LINES. A long one is set smaller until it is, and never under
 * 15px; see useFitLines. Nor is it under 15px on a short screen, where the
 * opening's type comes down a tenth: each size it is given is the larger of
 * that and 15px.
 *
 * The empty check is the safety mechanism behind a content file shipping a
 * line blank: one whose script has not been supplied yet renders as absence,
 * not as a gap, a placeholder or a guess.
 */
function SacredLine({
  entry,
  pack,
  theme,
  sizeClass,
}: {
  entry: PackBlessing;
  pack: TraditionPack;
  theme: Theme;
  /** The line's size where the pack sets no block of its own. */
  sizeClass: string;
}): ReactElement | null {
  const holder = useRef<HTMLDivElement>(null);
  /*
    A pack that composes its opening as one block (see CardHeadType) brings its
    own face, size and leading. The face and leading are handed to the script
    component as the two variables it already reads, so it keeps doing its own
    job — lang, dir, the leading travelling with the face — in the pack's
    chosen face. Regular weight, because the block's face has only that one.
  */
  const head = pack.cardHead;
  const scriptClass = head === null ? sizeClass : head.blessingClass;

  useFitLines(
    holder,
    `${entry.script}|${scriptClass}`,
    SACRED_LINE_MAX_LINES,
    SACRED_LINE_FLOOR,
  );

  if (entry.script.length === 0) {
    return null;
  }

  const { ScriptRun } = pack;
  const scriptStyle = {
    /* The shlok's own line: the accent on an older card, the Primary on one with a text pair. */
    color: textRoles(theme).heading,
    ...(head === null
      ? null
      : {
          fontWeight: 400,
          "--lifafa-devanagari": head.scriptFace,
          "--lifafa-devanagari-leading": head.blessingLeading,
          /* The same two for a pack whose script is Gurmukhi; each script component reads its own. */
          "--lifafa-gurmukhi": head.scriptFace,
          "--lifafa-gurmukhi-leading": head.blessingLeading,
        }),
  } as CSSProperties;

  return (
    <div ref={holder} className="flex w-full flex-col items-center gap-1.5">
      {/*
        First in the box, which is where useFitLines looks for it.

        The pack draws its own script line, because `dir` and `lang` belong on
        the element that actually holds the text — the bidi algorithm and the
        font matcher both key off it — and the rules differ per script in ways a
        shared caller must not be the one to decide. Arabic sets dir="rtl";
        Devanagari and Gurmukhi set dir="ltr" and carry their own measured
        leading with their face. `wrap-anywhere` is what keeps a long unbroken
        run inside a 360px card, which is the width this was checked at.
      */}
      {/* `whitespace-pre-line` so a verse supplied as two lines is set as two. */}
      <ScriptRun
        className={`w-full text-center wrap-anywhere whitespace-pre-line ${scriptClass}`}
        style={scriptStyle}
      >
        {entry.script}
      </ScriptRun>

      {/*
        Where a quoted line is from. Latin script, so explicitly left to
        right: under an RTL pack an unmarked Latin line has its punctuation
        pushed to the wrong end.
      */}
      {entry.source !== undefined && entry.source.length > 0 ? (
        <p
          dir="ltr"
          className="w-full text-center text-[calc(0.75*var(--card-rem,1rem)*var(--card-opening-text,1))] tracking-[0.04em]"
          style={{
            color: theme.textMuted,
            opacity: 0.8,
            ...(head === null ? null : { fontFamily: head.sourceFace }),
          }}
        >
          {entry.source}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Section min-height per sizing mode.
 *
 * "viewport" is right for the guest, whose screen is the frame. In the editor
 * the frame is a fixed 620px box, so a viewport-relative height would make
 * every section taller than the frame on a desktop monitor and misrepresent the
 * proportions — 80% of the frame height is the honest equivalent there.
 */
const PREVIEW_FRAME_HEIGHT = 620;

/**
 * Density scales section height and the gaps between lines together.
 *
 * A section is a centred group of three or four lines — measured on a 360x800
 * phone, the date is 123px of content and the note 76px.
 *
 * The card is read one swipe at a time, and a swipe should deliver one thing:
 * the names, or the date, or the venue. That only holds if a section is at
 * least as tall as the screen it lands on. Cutting "comfortable" to 0.45 to
 * close up the empty space put two sections on one screen and let their content
 * collide, which is a worse failure than the slack it was fixing — so the
 * default is back to a full viewport, and the emptiness is dealt with where it
 * actually belongs, in the padding each section keeps around its own content.
 *
 * "compact" sits just under a screen for a host who wants a shorter card and
 * accepts the next section peeking in; "airy" gives a section room past the
 * screen it is read on. The same scale applies in both sizing modes, so the
 * editor preview stays proportionally honest.
 */
const DENSITY_HEIGHT_SCALE: Record<CardDensity, number> = {
  compact: 0.9,
  comfortable: 1,
  airy: 1.2,
};

/** 1 leaves every section's existing gap untouched. */
const DENSITY_GAP_SCALE: Record<CardDensity, number> = {
  compact: 0.6,
  comfortable: 1,
  airy: 1.4,
};

function sectionMinHeight(
  sizing: CardSizing,
  density: CardDensity,
  frameHeight: number,
): string {
  const scale = DENSITY_HEIGHT_SCALE[density];

  return sizing === "viewport"
    ? `${Math.round(scale * 100)}svh`
    : `${Math.round(frameHeight * scale)}px`;
}

/**
 * The widest the calligraphy on the opening may be drawn: the width at which
 * it is CALLIGRAPHY_MAX_HEIGHT of the screen tall. The screen is the guest's
 * in "viewport" and the fixed frame in "frame", as for a section's height,
 * and `svh` like a section, so the piece does not change size as the
 * browser's bars come and go.
 */
function calligraphyMaxWidth(
  sizing: CardSizing,
  frameHeight: number,
  /** The piece's width over its height. */
  aspect: number,
): string {
  return sizing === "viewport"
    ? `calc(${CALLIGRAPHY_MAX_HEIGHT * 100}svh * ${aspect})`
    : `${Math.round(frameHeight * CALLIGRAPHY_MAX_HEIGHT * aspect)}px`;
}

/**
 * How tall the pinned decor bands are — the height of whatever is scrolling the
 * card, which is the same question `sectionMinHeight` answers for sections.
 *
 * The guest's screen in "viewport"; the editor's fixed frame in "frame", where
 * a viewport-tall band would scatter most of the motifs outside the 620px box
 * the host is looking at.
 *
 * `dvh`, not `svh`, and that is the fix for a frame whose bottom edge kept
 * appearing mid-screen. `svh` is the *smallest* the viewport ever gets — the
 * state with the address bar fully shown — so the moment Chrome on Android
 * collapses that bar the visible area is taller than the band and everything
 * pinned inside it stops reaching the bottom of the screen. `dvh` tracks the
 * viewport as it actually is, so the frame frames the whole screen and the
 * decor covers it, in both states.
 *
 * Sections deliberately keep `svh` — see `sectionMinHeight`. A section that
 * resized every time the address bar moved would reflow the text under the
 * guest's thumb; a decor band that resizes is drawing a rectangle nobody is
 * reading.
 */
function scrollportHeight(sizing: CardSizing, frameHeight: number): string {
  return sizing === "viewport" ? "100dvh" : `${frameHeight}px`;
}

/**
 * The first screen's height: the section's own, but never more than the screen
 * less FIRST_SCREEN_PEEK, whatever the density. An airy card is taller than the
 * screen everywhere else and still has to show where it goes on from here.
 *
 * `svh` like the sections, so the peek holds with the browser's bars showing,
 * and the safe area taken off too, because the cue sits above it. The cue's
 * height is read from --lifafa-cue-h, which is shorter on a short screen,
 * where the cue drops its second line (see globals.css).
 */
function firstScreenHeight(
  sizing: CardSizing,
  minHeight: string,
  frameHeight: number,
  /** What the divider under it needs above the cue, when that is more than the small rule's share of the peek. */
  dividerRoom: string = `${FIRST_SCREEN_PEEK - INVITED_CUE_HEIGHT}px`,
): string {
  return sizing === "viewport"
    ? `min(${minHeight}, calc(100svh - var(--lifafa-cue-h, ${INVITED_CUE_HEIGHT}px) - ${dividerRoom} - env(safe-area-inset-bottom, 0px)))`
    : `min(${minHeight}, ${frameHeight - FIRST_SCREEN_PEEK}px)`;
}

/**
 * Whether a block will actually put something on the page.
 *
 * Computed up front rather than discovered during render, because the dividers
 * depend on it: a divider belongs between two *rendered* sections, never
 * beside one that returned null.
 */
function blockRenders(
  block: CardBlock,
  draft: EventDraft,
  occasionId: OccasionId,
): boolean {
  if (block.kind === "custom") {
    return hasCustomContent(block.section);
  }

  if (!block.enabled) {
    return false;
  }

  /*
    A switch rather than a chain of inequalities, so a section added to
    CardSectionId that hides itself under some condition cannot quietly be
    forgotten here. The default is the honest answer for a section that always
    renders; the two that do not are named.
  */
  switch (block.id) {
    case "message":
      return hasMessage(draft);
    case "contact":
      return hasContacts(draft);
    case "countdown":
      return hasCountdown(draft);
    case "timeline":
      return hasTimeline(draft);
    case "family":
      return hasFamily(draft, occasionId);
    default:
      return true;
  }
}

function blockKey(block: CardBlock): string {
  return block.kind === "custom" ? block.section.id : block.id;
}

/**
 * The rendered block "Save the date" hangs under, as its blockKey.
 *
 * The countdown when it is on, because the block answers the question it
 * raises. Otherwise the date section, then the venue, which are the next best
 * neighbours for a calendar page; and failing all three, the last thing on the
 * card, so a host who switched the countdown off still gives their guests the
 * button. Null only for a card with nothing on it at all.
 *
 * Not a section of its own: it carries no minHeight and takes no screen, so it
 * sits directly under its anchor, above the divider that closes it off.
 */
const SAVE_THE_DATE_ANCHORS: readonly CardSectionId[] = [
  "countdown",
  "details",
  "venue",
];

function saveTheDateAnchor(visible: readonly CardBlock[]): string | null {
  for (const id of SAVE_THE_DATE_ANCHORS) {
    if (visible.some((block) => block.kind === "builtin" && block.id === id)) {
      return id;
    }
  }

  const last = visible.at(-1);
  return last === undefined ? null : blockKey(last);
}

/**
 * Which built-in section a scratch target names, if any.
 *
 * The target is phrased in the host's words — what is being hidden — and the
 * card is built out of sections, so the two need a single point of translation
 * rather than an id comparison at each place that cares.
 */
function scratchSection(target: ScratchTarget): CardSectionId | null {
  switch (target) {
    case "date":
      return "details";
    case "venue":
      return "venue";
    case "countdown":
      return "countdown";
    case "none":
      return null;
  }
}

/** What the panel says over each target, in the card's language. */
function scratchLabel(
  target: ScratchTarget,
  copy: CardCopy["scratch"],
): string | null {
  return target === "none" ? null : copy[target];
}

/**
 * Draws one block of the running order.
 *
 * `scratch` is non-null for at most one block on the card, and only for the
 * three built-ins that can carry a panel. It is handed down rather than applied
 * here on purpose: a panel wrapped around a whole section covers a screen-tall
 * box, which is the slab this replaces. Only the section knows which of its own
 * lines are the ones worth hiding — the date but not its rule, the venue and
 * the Maps link that would otherwise give it away, the countdown's units but
 * neither its heading nor the calendar buttons under it.
 */
/** The slotted ornaments the names' screen carries, already drawn. See SlotOrnaments. */
interface CoverDecor {
  aboveNames: ReactNode;
  corners: ReactNode;
  bottomClearance: number;
  /** The frame the names are set inside, for a pack that has one. */
  frame: FrameArt | null;
  /** The pair that stands either side of the names, for a pack that has one. */
  sides: { left: ReactNode; right: ReactNode } | null;
  /**
   * For a pack that sets its names in a frame the host picks (`framedNames`):
   * the frame, and the bottom-corner pair that stands beside the title under
   * it. The names' screen is then NamesFrameScreen, not CoverSection.
   */
  names: { frame: FrameArt; corners: CornerPair | null } | null;
}

function renderBlock(
  block: CardBlock,
  draft: EventDraft,
  theme: Theme,
  minHeight: string,
  pad: number,
  occasionId: OccasionId,
  scratch: ScratchConfig | null,
  /** The date's panel, for the countdown, which would otherwise give it away. */
  dateScratch: ScratchConfig | null,
  invite: CalendarInvite,
  language: CardLanguage,
  coverDecor: CoverDecor | null,
  /** The venue is behind a scratch panel, so the date's screen does not name it until it opens. */
  venueScratched: boolean,
  /** The royal scroll the date unrolls on, for a card whose host chose it. */
  scroll: ScrollArt | null,
  /** Whose dress the couple's figures wear, whether they are shown at all, and the couple's own photographs where Lifafa has set them. */
  couple: { traditionId: TraditionId; illustration: boolean; photos: CouplePhotos },
  /** The painting above the venue's name, for a card whose host chose one. */
  venueIllustration: VenueArt | null,
  /** Whether the countdown carries the calendar button: not when "Save the date" hangs under it with its own. */
  calendarButton: boolean,
  /**
   * The countdown's inset at the top. It is a stack now, a script heading down
   * to a button, and tall enough to climb into the dissolve as the head screen
   * did, so it clears the whole of it above itself, as that does.
   */
  countdownPadTop: number,
  /** "You are invited", for the names' screen when it is the one the guest lands on. */
  invited: ReactNode,
  /** The strip of paper over the date, for a card whose host chose to have it torn open. */
  tear: TearConfig | null,
  /**
   * Whether the names' screen follows the painted scene: then it starts
   * NAMES_UNDER_SCENE under the painting's end and is as tall as what is in
   * it, in place of a screen with the names in its middle.
   */
  underScene: boolean,
): ReactElement | null {
  if (block.kind === "custom") {
    return (
      <CustomSection
        section={block.section}
        theme={theme}
        minHeight={minHeight}
        pad={pad}
      />
    );
  }

  switch (block.id) {
    case "cover":
      /* The names in the frame the host picked, where the pack sets them in one. */
      if (coverDecor !== null && coverDecor.names !== null) {
        return (
          <NamesFrameScreen
            draft={draft}
            theme={theme}
            occasionId={occasionId}
            language={language}
            invited={invited}
            aboveNames={coverDecor.aboveNames}
            frame={coverDecor.names.frame}
            corners={coverDecor.names.corners}
            height={minHeight}
            /* It fills its screen, so it clears the dissolve above itself as the countdown does. */
            padTop={underScene ? NAMES_UNDER_SCENE : countdownPadTop}
            padBottom={pad}
            flow={underScene}
          />
        );
      }

      return (
        <CoverSection
          draft={draft}
          theme={theme}
          minHeight={underScene ? "0px" : minHeight}
          pad={pad}
          padTop={underScene ? NAMES_UNDER_SCENE : undefined}
          occasionId={occasionId}
          language={language}
          invited={invited}
          aboveNames={coverDecor?.aboveNames ?? null}
          corners={coverDecor?.corners ?? null}
          bottomClearance={coverDecor?.bottomClearance ?? 0}
          frame={coverDecor?.frame ?? null}
          sides={coverDecor?.sides ?? null}
        />
      );
    case "details":
      return (
        <DetailsSection
          draft={draft}
          theme={theme}
          minHeight={minHeight}
          pad={pad}
          scratch={scratch}
          language={language}
          invite={invite}
          occasionId={occasionId}
          venueScratched={venueScratched}
          scroll={scroll}
          tear={tear}
        />
      );
    case "countdown":
      return (
        <CountdownSection
          draft={draft}
          theme={theme}
          minHeight={minHeight}
          pad={pad}
          padTop={countdownPadTop}
          scratch={scratch}
          dateScratch={dateScratch}
          sessionKey={invite.url === null ? null : invite.code}
          language={language}
          isWedding={occasionId === "wedding"}
          invite={invite}
          occasionId={occasionId}
          traditionId={couple.traditionId}
          calendarButton={calendarButton}
        />
      );
    case "venue":
      return (
        <VenueSection
          draft={draft}
          theme={theme}
          minHeight={minHeight}
          pad={pad}
          scratch={scratch}
          language={language}
          illustration={venueIllustration}
        />
      );
    case "timeline":
      return (
        <TimelineSection
          draft={draft}
          theme={theme}
          minHeight={minHeight}
          pad={pad}
          language={language}
          invite={invite}
          occasionId={occasionId}
          traditionId={couple.traditionId}
        />
      );
    case "family":
      return (
        <FamilySection
          draft={draft}
          theme={theme}
          minHeight={minHeight}
          pad={pad}
          occasionId={occasionId}
          traditionId={couple.traditionId}
          language={language}
          illustration={couple.illustration}
          photos={couple.photos}
        />
      );
    case "contact":
      return (
        <ContactSection
          draft={draft}
          theme={theme}
          minHeight={minHeight}
          pad={pad}
          language={language}
        />
      );
    case "message":
      return (
        <MessageSection
          draft={draft}
          theme={theme}
          minHeight={minHeight}
          pad={pad}
        />
      );
  }
}

/**
 * The invitation itself: a narrow vertical page the guest scrolls through,
 * rather than one fixed rectangle.
 *
 * The canvas owns the background so the whole run of sections reads as a single
 * continuous card — sections are transparent and only contribute content.
 */
export default function CardCanvas({
  draft,
  theme,
  config,
  motifs,
  sizing,
  audience,
  invite,
  weather = null,
  weatherTheme = null,
  fluid = false,
  fillsPhone = false,
  frame = true,
  ground = "card",
  closingNote,
  frameHeight = PREVIEW_FRAME_HEIGHT,
}: {
  draft: EventDraft;
  theme: Theme;
  config: CardConfig;
  motifs: readonly Motif[];
  sizing: CardSizing;
  /**
   * Whether the card grows with a tablet or laptop screen, from 768px up.
   *
   * Only the guest's invitation passes it. The editor's frame and its full
   * screen preview both draw the card inside a phone-sized box of their own,
   * and a card that sized itself off the screen would burst out of it. Below
   * 768px it changes nothing at all — see lib/cardScale.ts.
   *
   * Implies `fillsPhone`.
   */
  fluid?: boolean;
  /**
   * Whether the card fills a phone wider than its 420px design width, and
   * grows with it, from 421px to 767px.
   *
   * The guest's invitation, through `fluid`, and the full screen preview,
   * which is the whole screen on a phone. Never the editor's frame, which is
   * a phone-sized box of its own. At 420px and below it changes nothing at
   * all — see lib/cardScale.ts.
   */
  fillsPhone?: boolean;
  /**
   * Whether the card draws its own border. Off on the guest's page, where one
   * border is drawn for the whole page, the reply form and the note under it
   * included, so it does not stop where the card stops. The card still stands
   * clear of the border either way. See InviteExperience.
   */
  frame?: boolean;
  /**
   * Who lays the card's ground: its colour and its royal texture. The card
   * itself, unless it is on the guest's page, where the page lays one ground
   * under the card and everything after it, so the texture runs on past the
   * card's end with no seam. The page's layer carries the texture's marker,
   * so a pinned band still finds it and keeps its tile in register; see
   * RoyalTextureFill.
   */
  ground?: "card" | "page";
  /**
   * Where the hosts' closing words go (ThankYouNote): the host's note, or the
   * card's thanks where there is none.
   *
   * "card": at the card's own end, after its last section, in the editor's
   * previews, where there is no reply form for them to follow. "page": the
   * guest's page draws them after the reply form. Either way the note is not
   * a section among the others, so the page does not close twice. Absent (a
   * printed copy, the home page's demos): the note is the section it was,
   * and there are no thanks.
   */
  closingNote?: "card" | "page";
  /**
   * In "frame" sizing, how tall the frame is, in px: what a section is sized
   * against and how tall the pinned decor is. The editor's 620px box unless
   * said otherwise; the home page's phone frames are taller for their width.
   * Does nothing in "viewport" sizing.
   */
  frameHeight?: number;
  /** Decides whether guest interactions — the scratch panel — are live. */
  audience: CardAudience;
  /**
   * The invitation the calendar links point back at.
   *
   * On the canvas rather than on a section because it is the one piece of the
   * card that does not come from the draft: an invite code is minted when the
   * event is saved, and the editor's previews have none yet — they pass
   * PREVIEW_INVITE and get the buttons without a link inside the file.
   */
  invite: CalendarInvite;
  /**
   * The reading to show under the card, or null for no weather at all.
   *
   * Resolved on the server and handed down finished, never fetched from here.
   * Null covers every reason there might be nothing to show — the host switched
   * it off, the venue could not be located, Open-Meteo was down, the date is in
   * the past — and every one of them renders the same way, which is nothing.
   * The editor's previews pass nothing and get a card without it.
   */
  weather?: EventWeather | null;
  /** Raw, as stored. Resolved inside the panel. */
  weatherTheme?: string | null;
}): ReactElement {
  const { style } = config;
  const minHeight = sectionMinHeight(sizing, style.density, frameHeight);
  const bandHeight = scrollportHeight(sizing, frameHeight);
  const visible = config.blocks.filter(
    (block) =>
      blockRenders(block, draft, config.occasionId) &&
      /* The note is the closing words, where something draws them; see `closingNote`. */
      !(closingNote !== undefined && block.kind === "builtin" && block.id === "message"),
  );

  /*
    The one place the card's language is read. Everything it writes for itself
    below is handed this rather than reaching for the config again.
  */
  const language = config.language;
  const copy = cardCopy(language);

  const isHostPreview = audience === "host-preview";
  /*
    A card shown as a picture of itself, or laid out for paper, a few sections
    at a time: the calendar strip a card without a date screen carries is a
    button, and belongs to neither.
  */
  const still = useCardStill();
  /*
    The reveal on the date's screen, and the scratch target the card obeys
    under it. ONE REVEAL, NEVER TWO: a card whose date unrolls on the royal
    scroll has no scratch layer over that date, wherever on the card the date
    would otherwise be hidden — the countdown and the calendar page included,
    since they all read the one target resolved here.
  */
  const dateReveal = dateRevealOf(config.dateReveal, config.scratchTarget);
  const scratchTarget = scratchTargetUnder(dateReveal, config.scratchTarget);
  const hiddenSection = scratchSection(scratchTarget);
  const panelLabel = scratchLabel(scratchTarget, copy.scratch);

  /*
    What a guest cannot see yet: the target, when its section is on the card
    to carry the panel. The host's preview clears every panel, so nothing is
    concealed from them.
  */
  /*
    Or the date, under its strip of paper (TearReveal), on a card whose date
    is torn open and has a screen to be torn open on. It is the same secret
    as a scratched date: what repeats the date elsewhere waits for it.
  */
  const dateTorn =
    dateReveal === "tear" &&
    visible.some((block) => block.kind === "builtin" && block.id === "details");
  const concealed: ScratchTarget =
    !isHostPreview && dateTorn
      ? "date"
      : !isHostPreview &&
          panelLabel !== null &&
          visible.some(
            (block) => block.kind === "builtin" && block.id === hiddenSection,
          )
        ? scratchTarget
        : "none";

  const fontPair = getFontPair(style.fontPairId);
  const namesFace = namesFaceOf(fontPair);

  /*
    Colour resolution order: the host's accent override, then the selected
    palette, then the theme as the last resort. Sections read colours from the
    theme object they are handed, so composing one effective theme here is what
    makes an override reach every divider, motif, scroll cue and accent line at
    once.

    Lifted into lib/cardTheme.ts, because the card is no longer the only thing
    that needs it: the guest's reply form sits directly under this and was
    reading the raw theme, which put cream labels on a cream card.
  */
  const effectiveTheme: Theme = composeCardTheme(theme, style);
  /* The royal texture as this card's colour takes it, or null on a card without it. */
  const texture = royalTextureOn(config.royalTexture)
    ? royalTextureLayer(
        effectiveTheme.background,
        /* The damask, on every card saved before there was a choice of pattern. */
        royalTexturePatternOf(config.royalTexturePattern),
      )
    : null;

  /*
    The one tile this card is woven from, asked for with the page: it is the
    card's ground, on the first screen, and a background image is otherwise not
    fetched until the stylesheet has been applied. Never the other tiles.
    Deduplicated by React, so calling it on every render costs nothing.
  */
  if (texture !== null) {
    preload(texture.src, { as: "image" });
  }

  /*
    Whenever the event has a date, whether or not the countdown is on. It
    returns null by itself for a card without one, and it never takes a
    divider of its own, so an empty one leaves nothing behind.

    A date behind a panel is behind one on the calendar page too, in the same
    colours, and the two are one secret: see ScratchReveal.tsx. The venue has
    no panel there, only a line that waits for the venue's own.
  */
  const calendarAnchor = saveTheDateAnchor(visible);
  /*
    The date's own screen carries the "Save the date" heading and the calendar
    button now (DetailsSection), so the block below is drawn only on a card
    whose host has switched that section off: it is how such a card still
    offers the button.
  */
  const hasDateScreen = visible.some(
    (block) => block.kind === "builtin" && block.id === "details",
  );
  /*
    The date's panel wherever else the date would show: the calendar page
    under the countdown, and the countdown itself, whose "80 days" would give
    a hidden date away. All carry the "date" target, so any one opens all.
  */
  const dateScratch: ScratchConfig | null =
    /* Not under the paper strip: that card has no scratch panel anywhere. */
    concealed === "date" && !dateTorn
      ? {
          accent: effectiveTheme.accent,
          surface: effectiveTheme.surface,
          label: copy.scratch.short,
          phrases: copy.scratch,
          preCleared: false,
          target: "date",
        }
      : null;
  const saveTheDate = (
    <SaveTheDate
      draft={draft}
      theme={effectiveTheme}
      invite={invite}
      occasionId={config.occasionId}
      language={language}
      dateScratch={dateScratch}
      venueScratched={concealed === "venue"}
    />
  );

  /*
    How strong the decor is allowed to get on this particular card.

    Measured rather than fixed, because the answer genuinely varies: the same
    scatter that leaves midnight's muted text at 5.6:1 would take cream's below
    3:1, and a host who picks their own accent moves the number again — which a
    hardcoded ceiling could never follow. textMuted is what is measured because
    it is the closest of the card's colours to its background, so whatever it
    can carry, textPrimary can carry comfortably.

    Cheap enough to sit in render: one scan of at most 76 steps of integer
    arithmetic, with no allocation per step and no dependence on the clock.
  */
  const decorMaxAlpha = maxOverlayAlpha(
    effectiveTheme.accent,
    effectiveTheme.background,
    effectiveTheme.textMuted,
    DECOR_CEILING,
  );

  /*
    THE SINGLE GATE ON THE WHOLE ORNAMENT FEATURE, for every tradition.

    One lookup, checked once. A tradition with no pack resolves to null, the
    ornament list comes out empty, every `includes` below is false, the greeting
    and blessing lookups are handed null, and no ornament layer mounts — which
    is exactly what a card carried before any pack existed. Not seven separate
    branches that could disagree, and no tradition named anywhere below.
  */
  const pack = getTraditionPack(config.traditionId);
  /*
    Read through the retired-calligraphy map, so a card saved with a piece that
    has since left its pack opens with the piece that replaced it rather than
    with nothing at its head — and down to one piece of calligraphy, so a card
    saved when several were allowed never heads with two.
  */
  const ornaments: readonly AnyOrnamentId[] =
    pack !== null
      ? withOneCalligraphy(
          withoutRetiredCalligraphy(config.ornamentConfig.enabledOrnaments),
          pack.calligraphyIds,
        )
      : [];

  /*
    The sacred line. Not drawn while the calligraphy above it says the same
    phrase: the card would read it twice. The choice itself is untouched.

    The greeting is not drawn on any card: the opening is the heading, the
    calligraphy and this line. A card's greetingId stays as it was saved.
  */
  const blessing = blessingSaidByCalligraphy(config.ornamentConfig.blessingId, ornaments)
    ? null
    : (pack?.findBlessing(config.ornamentConfig.blessingId) ?? null);

  /*
    Resolves to nothing wherever a content file still ships empty strings, which
    today is every line of four of the six packs.
  */
  const hasBlessing = (blessing?.script.length ?? 0) > 0;

  /* Drawn at the top of the opening, so only on a card that has one. */
  const topImage = cardTopImage(config);
  /* And the line Lifafa set for it to open with, under that picture. */
  const topGreeting = cardTopGreeting(config);

  /*
    The three claims a pack can make on an ornament, and what is left over.

    An ornament that hangs is placed by HangingLayer, the cover arch frames the
    cover and the divider rules between sections. EVERYTHING ELSE GOES TO
    CornerLayer — computed here rather than listed, because this is the only
    place that can see all three claims at once, and an ornament that no layer
    claims is an ornament the host can switch on and never see.
  */
  const hangingIds = hangingIdsFor(pack);
  /*
    A fourth claim, for a pack whose ornaments have places: whatever its slots
    hold is drawn in its slot and nowhere else. This is what keeps a Ganesh out
    of the scatter, where it used to land beside the venue.
  */
  const slotIds = slottedIds(pack);
  const scatterIds =
    pack === null
      ? []
      : pack.ornaments
          .map((ornament) => ornament.id)
          .filter(
            (id) =>
              !hangingIds.includes(id) &&
              !slotIds.includes(id) &&
              id !== pack.coverArchId &&
              id !== pack.dividerId &&
              !pack.calligraphyIds.includes(id),
          );

  /*
    The calligraphy that heads the card: the one panel the host switched on,
    if any — `ornaments` holds at most one.

    Resolved here beside the divider and the arch, because those three are the
    claims that keep an ornament out of the scatter — and a claim made in one
    place and honoured in another is how an ornament ends up sprinkled across
    the card at 30px.
  */
  const calligraphy =
    pack === null
      ? []
      : pack.calligraphyIds
          .filter((id) => ornaments.includes(id))
          .map((id) => pack.findOrnament(id))
          .filter((entry) => entry !== null);

  const dividerId = pack?.dividerId ?? null;
  const archId = pack?.coverArchId ?? null;
  /*
    Resolved through the pack, never named here. Each pack nominates its own
    divider and its own cover arch, so this file draws whichever the tradition
    in hand supplies — a running border and a mosque arch under Muslim, a floral
    band and a gurudwara arch under Sikh, an olive branch and a gothic arch
    under Christian, and nothing at all under a pack that nominates neither.
  */
  const dividerOrnament =
    dividerId !== null && ornaments.includes(dividerId)
      ? (pack?.findOrnament(dividerId) ?? null)
      : null;
  const archOrnament =
    archId !== null && ornaments.includes(archId)
      ? (pack?.findOrnament(archId) ?? null)
      : null;
  const useArch = archOrnament !== null;

  /*
    The slots, read once. The top border is HangingLayer's and reads the same
    list; the other two are the names' screen's, handed to it below.
  */
  const slots = resolveSlots(pack, ornaments);
  /* The same line the cover draws between a light card and a dark one. */
  const lightGround = relativeLuminance(effectiveTheme.background) > 0.4;

  /*
    Every chosen picture fetched as the page loads. Under a cover the card is
    mounted from the first paint, so its images already start then; this puts
    them at the front of the queue, so none is still arriving as the envelope
    opens. React deduplicates the hints, so it costs nothing per render.

    Except the names' ornaments on a card that opens with a blessing or
    calligraphy, while a guest's cover holds what is below the first screen:
    the names are the second screen there, and theirs come once the hold is
    let go, with a render that asks for them then. See CoverHoldContext.
  */
  const firstIsCover = visible[0]?.kind === "builtin" && visible[0].id === "cover";
  /* The first screen is the opening, and the names the screen after it. */
  const opensWithHead = firstIsCover && (hasBlessing || calligraphy.length > 0);
  const namesHeld = useCoverHold() && !(firstIsCover && !opensWithHead);

  for (const entry of [
    slots.top,
    ...(namesHeld
      ? []
      : [slots.aboveNames, slots.corners?.left ?? null, slots.corners?.right ?? null, slots.frame, slots.sides]),
  ]) {
    if (entry?.src !== undefined) {
      preload(entry.src, { as: "image" });
    }
  }

  /*
    An ornament on the card is not also a motif in the scatter over the
    writing — see motifsWithout.
  */
  const scatterMotifs = motifsWithout(motifs, ornaments);

  /*
    The opening screen — calligraphy, mantra, shlok — reads as one composed
    block, and the faint scatter drifting behind it read as noise through the
    lettering. So the scatter is faded out while that screen is the one on
    screen, and back in as the guest moves on to the names. Only on a card that
    has such a screen: the cover block renders and carries a head.
  */
  const cardHasHead =
    (hasBlessing || calligraphy.length > 0) &&
    visible.some((block) => block.kind === "builtin" && block.id === "cover");
  const { ref: headRef, isOnScreen: headOnScreen } = useOnScreen<HTMLDivElement>(
    0.5,
    cardHasHead,
  );
  /* Its words are kept off what is drawn in the card's two top corners, where the pack has that. */
  useClearOfCorners(headRef, cardHasHead && slots.topCorners !== null);
  /* The painted scene's room in the first screen, which its layer is drawn over; see SceneScreen. */
  const sceneSlot = useRef<HTMLDivElement>(null);

  /*
    The chosen calligraphy's mask, fetched as the page loads. A CSS mask image
    is fetched in CORS mode, so the hint says so too — a hint in the default
    mode would be a second, unused download of the same file.
  */
  const calligraphyMasks = calligraphy
    .map((panel) => calligraphyMask(panel.id as CalligraphyId))
    .filter((mask) => mask !== null);

  for (const mask of calligraphyMasks) {
    preload(mask, { as: "image", crossOrigin: "anonymous" });
  }

  /*
    The first screen's pictures that are drawn as CSS rather than as <img>, for
    the cover to wait on before it appears — see lib/cardReady.ts. Its <img>
    elements it finds for itself, under the first screen's own marker. The top
    border and a flower frame are on every screen, the first included; the
    calligraphy mask only on a card that opens with it.
  */
  const firstScreenImages = [
    slots.top?.src,
    isPhotoBorder(config.borderStyle)
      ? flowerFrameSrc(config.borderStyle)
      : undefined,
  ].filter((src) => src !== undefined);
  /* The top corners' mask is on the first screen of every card that has it. */
  const topCornersMask = slots.topCorners?.mask;

  if (topCornersMask !== undefined) {
    preload(topCornersMask, { as: "image", crossOrigin: "anonymous" });
  }

  const firstScreenMasks = [
    ...(cardHasHead ? calligraphyMasks : []),
    ...(topCornersMask !== undefined ? [topCornersMask] : []),
  ];

  /*
    Where the arch has to sit so it does not cross the border.

    These are the only two things on the card drawn to its own edges, and at
    360px they land on each other: the arch's jambs stand at 16px, inside every
    border band, and its apex at 20px is straight through the garland. The arch
    is the one that moves — a frame that dodged the contents of the card would
    stop being a frame — so it is pushed in until it sits inside the border,
    which is also the right reading of the two: the border is the card's edge
    and the arch is a thing printed on the card.

    Zero on a card with no border, so the arch keeps exactly the inset it had.
  */
  const clearance = borderClearance(config.borderStyle);
  const archInsetX = Math.max(ARCH_INSET_X, clearance.x);
  const archInsetTop = Math.max(ARCH_INSET_TOP, clearance.y);

  /*
    Room at the head of the card for a border that hangs into it.

    Only the garland needs any: it is a 92px swag whose whole point is that it
    dips in the middle, which is exactly where the cover sets the names, and at
    360px the dip landed across the first line of them. The four framing styles
    keep to a band shallower than a section's own padding and ask for nothing.

    Applied once, to the first screen only, rather than to every section.
    Further down the card it is not needed: a section centres its content, so
    by the time the guest is reading the date it sits around 150px from the top
    of the screen, well below anything the frame draws. Text passing under the
    swag mid-scroll is the same accepted behaviour as text passing under the
    lanterns, and at half opacity it reads as the ornament it is.

    A FLOOR, NOT A PUSH. It used to be padding on the column above the first
    screen, which moved the whole screen down by the swag's depth whether the
    names were anywhere near it or not: a garland card opened with its names
    56px lower than the same card without one. As the least the first screen
    may inset its content by, it only ever acts when the content is tall enough
    to reach the swag — see `firstScreenPad`.
  */

  /*
    And room down each side, for a border that stands in the margin.

    Applied to the column rather than to its head, because that is where the
    two clearances differ: the top of a frame is passed once, on the way in,
    while its sides are beside every line of every section for the whole scroll.
    Zero for all five drawn borders — their deepest band is 28px, which is the
    section padding they were already clearing. The three photographs each ask
    for their own, measured off their own artwork.
  */
  const contentSideInset = Math.max(0, clearance.x - SECTION_SIDE_PAD);

  /*
    What the names' screen carries. The corners stand no nearer the edges than
    a border's own clearance, so a flower frame is never drawn over.
  */
  const cornerInset = Math.max(CORNER_INSET, clearance.x);
  /* A pack that sets its names in a frame the host picks; see NamesFrameScreen. */
  const framedNames = pack?.framedNames === true;
  const coverDecor: CoverDecor | null =
    !framedNames &&
    slots.aboveNames === null &&
    slots.corners === null &&
    slots.frame === null &&
    slots.sides === null
      ? null
      : {
          /*
            The arch the names are set inside. Its doorway is the pack's own
            measurement of its own picture; nothing here knows it is an arch.
          */
          frame:
            slots.frame?.src !== undefined && pack?.frameOpening != null
              ? {
                  src: slots.frame.src,
                  aspect: slots.frame.aspect,
                  width: FRAME_WIDTH,
                  words: pack.frameOpening,
                }
              : null,
          sides:
            slots.sides !== null
              ? {
                  left: (
                    <SideFlag entry={slots.sides} side="left" accent={effectiveTheme.accent} />
                  ),
                  right: (
                    <SideFlag entry={slots.sides} side="right" accent={effectiveTheme.accent} />
                  ),
                }
              : null,
          aboveNames:
            slots.aboveNames !== null ? (
              <AboveNames entry={slots.aboveNames} accent={effectiveTheme.accent} />
            ) : null,
          corners:
            slots.corners !== null ? (
              <CornerPieces
                corners={slots.corners}
                accent={effectiveTheme.accent}
                inset={cornerInset}
              />
            ) : null,
          bottomClearance:
            slots.corners !== null ? cornerClearance(cornerInset, slots.corners) : 0,
          names: framedNames
            ? {
                frame: namesFrameArt(namesFrameOf(config.namesFrame)),
                corners: slots.corners,
              }
            : null,
        };

  /* Normalised once here, so the gate below and the layer read the same thing. */
  const butterflies = butterflyStyle(config.butterflies);
  /* A card saved before leaves had their own switch keeps them with its butterflies. */
  const leaves = leavesOn(config.leaves, config.butterflies);
  const petals = petalStyle(config.petals);
  /* Rose on every card saved before there was a choice of flower. */
  const petalFlower = petalFlowerType(config.petalFlower);

  /*
    How far down the screen the ornaments reach.

    Asked of the layer that owns their positions rather than guessed here, so a
    lantern moved deeper carries the whole card's spacing with it. Feeds the
    section padding below, and the dissolve, and nothing has to be kept in sync
    by hand.
  */
  const hangingBand = hangingDepth(pack, ornaments);

  /*
    What every section insets its content by, top and bottom alike.

    THE BUG THIS FIXES. The hanging layer is pinned to the top of the screen, so
    whichever section is filling the screen has the lanterns hanging directly
    over its own first line. Only the cover was clearing them, which is why the
    date rendered behind the string of lights and could not be read at all.
    `hangingDepth` exists for precisely this and is now asked by every section
    rather than by one of them.

    Applied to the bottom as well as the top, and that symmetry is the point: a
    section centres its content in whatever box the padding leaves, so equal
    padding is what keeps the group optically centred instead of pushing it low
    while clearing the band. Border-box sizing means neither inset adds to the
    section's height — it stays exactly the viewport it is supposed to fill.
  */
  const sectionPad = Math.max(SECTION_TOP_PAD, hangingBand);

  /* The first screen's inset: a section's, or the border's clearance if that is deeper. */
  const firstScreenPad = Math.max(sectionPad, clearance.y);

  /* See FIRST_SCREEN_PEEK. */
  const firstScreenBox = firstScreenHeight(sizing, minHeight, frameHeight);

  /*
    What the head screen insets by, which is not what a section insets by.

    A section insets to `sectionPad` — where the ornaments stop — and gets away
    with it because it centres a line of text in a screen-tall box, so the line
    lands far below the dissolve's ramp whatever the padding says. The head
    screen does not: it stacks a calligraphic panel, a greeting and a dua, and
    the taller that stack grows the higher its first item climbs. With lanterns
    on and a dua picked, the Bismillah's top edge came to rest at 125px against
    a dissolve that runs to 190 — and the upper half of it was washed into the
    background. The bug read as the calligraphy vanishing the moment a dua was
    chosen, because choosing one is what made the stack tall enough.

    So this clears the whole dissolve rather than the ornaments alone, asked of
    the layer that draws it. `min-height` and not `height`, so on the rare card
    where the stack no longer fits between the two the screen grows a little
    instead of pushing its own head off the top.
  */
  const fadeDepth = scrollFadeDepth(hangingBand);
  const headPadTop = Math.max(sectionPad, fadeDepth.top);
  const headPadBottom = Math.max(sectionPad, fadeDepth.bottom);

  /*
    The blessing's inset is now the same wherever the cover sits in the running
    order. It used to be applied only to the first block, because the hanging
    layer was pinned to the top of the *card* and was long past by the second
    section. The layer is pinned to the top of the *screen* now — the lanterns
    are overhead on every section — so a cover the host has moved down the card
    meets exactly the same lanterns the first one would.
  */

  /* Consumed by the sections through inheritance, so a change is instant. */
  const cssVariables = {
    /*
      Each is the pair's stack for its role, Latin face then Devanagari face,
      so a Hindi heading or name is set in the pair's own Devanagari face.
    */
    "--card-heading": fontFamilyOf(
      pairRoleVar(fontPair, "heading"),
      fontPair.headingFallback,
    ),
    "--card-heading-weight": String(fontPair.headingWeight),
    "--card-names": fontFamilyOf(namesFace.variable, namesFace.fallback),
    "--card-names-weight": String(namesFace.weight),
    "--card-names-scale": String(namesFace.scale),
    "--card-names-leading": String(namesFace.leading),
    "--card-names-tracking": namesFace.tracking,
    "--card-names-word-spacing": namesFace.wordSpacing,
    "--card-gap-scale": String(DENSITY_GAP_SCALE[style.density]),
  } as CSSProperties;

  /*
    The rule between two sections: the pack's divider when the host switched
    it on, the card's flourish otherwise.

    No padding of its own. The sections above and below each end in their own
    `py-10`, so the divider already sits 40px clear of the content on both
    sides — the same inset a section keeps at its top. Padding here was adding
    a band of nothing on top of that, which is what left the gap under the
    names.

    The art class only when the pack's divider is drawn: the flourish sizes
    itself in card pixels already, and the rule would size it from an
    --art-width it was never given.
  */
  /*
    The garland, when the card has one: the host's own choice of flower, or
    its tradition's. It takes the place of whatever rule the card had between
    its sections. "None" gives that back: the pack's own divider when the host
    switched one on — the arabesque band, the olive branch — and the hairline
    flourish otherwise.
  */
  const floralDivider = dividerArt(dividerStyleOf(config.divider, config.traditionId));

  /*
    A first screen that is a section, not the opening, is followed by the
    card's ordinary divider, and that may be a garland: three to five times as
    tall as the rule the peek was measured for. So that screen stops shorter
    by the garland's own height, and the whole garland shows above the cue. It
    used to stop where the opening does, and the cue was set across the roses.
  */
  const sectionFirstScreenBox =
    floralDivider !== null
      ? firstScreenHeight(sizing, minHeight, frameHeight, garlandRoom(floralDivider))
      : firstScreenBox;

  /*
    `floral` is false for the one rule that is not between two sections: the
    one under the opening on the first screen, which is fitted to the pixel
    above the cue and stays the small flourish it was measured as.
  */
  const divider = (key: string, floral: boolean = true): ReactElement =>
    floral && floralDivider !== null ? (
      <FloralDivider key={`divider-${key}`} art={floralDivider} />
    ) : (
    <div
      className={
        dividerOrnament !== null
          ? "lifafa-card-art flex justify-center"
          : "flex justify-center"
      }
      style={
        dividerOrnament !== null
          ? artWidth(
              dividerOrnament.aspect >= 1
                ? DIVIDER_SIZE
                : DIVIDER_SIZE * dividerOrnament.aspect,
            )
          : undefined
      }
    >
      {/*
        The vine takes the divider's place rather than joining it — two
        ornaments stacked on one hairline reads as a mistake. Sized wider than
        the flourish because it is a repeating band and needs the width to show
        more than one repeat.
      */}
      {dividerOrnament !== null ? (
        <dividerOrnament.Component
          instanceId={`divider-${key}`}
          size={DIVIDER_SIZE}
          /* A drawing is held back to a rule's weight; a picture is shown as it was painted. */
          style={{
            color: effectiveTheme.accent,
            opacity: dividerOrnament.src !== undefined ? 1 : 0.55,
          }}
        />
      ) : (
        <CardFlourish accent={effectiveTheme.accent} className="opacity-50" />
      )}
    </div>
    );

  /* The paper over the date, in this card's colours; see lib/tearReveal.ts. */
  const tearPaper = tearPaperColor(effectiveTheme);
  const tear: TearConfig | null = dateTorn
    ? {
        paper: tearPaper,
        ink: tearInkColor(effectiveTheme, tearPaper),
        label: copy.tear.hint,
        openLabel: copy.tear.open,
        /* The host edits; the guest tears. */
        preCleared: isHostPreview,
      }
    : null;

  /*
    The painted scene on the first screen, on every tradition's card: the
    palace garden unless the host picked another or turned it off, by night on
    a dark card. Its room is in the flow of that screen, under its last line,
    and as wide as the card: `inset` is how far the box it is put in stands
    in from the card's edge, which is what it steps back out by. The painting
    itself is a layer of the card, drawn over that room from under the layer
    that flies. See SceneScreen.
  */
  const scenePicture = sceneArtFor(sceneOf(config.scene), effectiveTheme.background);
  const sceneAt = (inset: string): ReactElement | null =>
    scenePicture !== null ? (
      <div
        ref={sceneSlot}
        aria-hidden="true"
        className="lifafa-scene-slot pointer-events-none"
        style={
          {
            "--scene-inset": inset,
            /* Where this painting's sky ends; an opening sizes the slot from it (globals.css). */
            "--scene-hill": String(scenePicture.horizon),
            "--scene-cap":
              sizing === "viewport"
                ? `${SCENE_MAX_HEIGHT * 100}svh`
                : `${Math.round(frameHeight * SCENE_MAX_HEIGHT)}px`,
          } as CSSProperties
        }
      />
    ) : null;
  /*
    Where the words of an opening with a scene start: a set step under the
    foot of what is across the top of the card, whichever of it is lowest, and
    a tenth of the screen down on a card with nothing there. Never above a
    border's own clearance. What hangs comes down a size on a short screen
    (--card-opening), and the step is measured from where it then ends.

    ONLY WHAT SPANS THE MIDDLE OF THE CARD COUNTS: a garland, the hanging
    lights. What is drawn in the two top corners alone (the mandala) leaves
    the middle clear, and the words start under it as on a card with nothing
    there. They are only kept off the corner pieces themselves: brought down
    by what the widest line needs to clear a circle, where it needs anything,
    which is measured and left in CORNER_CLEAR_VARIABLE (useClearOfCorners).
  */
  const garlandDepth = config.borderStyle === "hangingGarland" ? clearance.y : 0;
  const openingPadTop = `max(${cardPx(clearance.y)}, var(${CORNER_CLEAR_VARIABLE}, 0px), ${
    hangingBand > 0 || garlandDepth > 0
      ? `calc(max(${cardPx(hangingBand)} * var(--card-opening, 1), ${cardPx(garlandDepth)}) + ${cardPx(OPENING_UNDER_DECOR)})`
      : sizing === "viewport"
        ? `${OPENING_FROM_TOP * 100}svh`
        : `${Math.round(frameHeight * OPENING_FROM_TOP)}px`
  })`;
  /* The opening is a screen tall where it fits, whatever the card's density makes of a section. */
  const openingScreen = sizing === "viewport" ? "100svh" : `${frameHeight}px`;
  /* Whether the card's first screen is an opening with the scene in it. */
  const openingHasScene =
    scenePicture !== null &&
    visible[0]?.kind === "builtin" &&
    visible[0].id === "cover" &&
    (hasBlessing || calligraphy.length > 0);

  /* The column's own inset, and the opening's 28px inside it (its px-7, which grows with a fluid card). */
  const SCENE_IN_COLUMN = "var(--card-content-inset, 0px)";
  const SCENE_IN_OPENING = `calc(var(--card-content-inset, 0px) + 7 * var(--spacing, 0.25rem))`;

  /*
    The running head: the couple, or whoever the card names. Nothing for a
    card that names nobody yet, which would only pin the placeholder up there.
  */
  const headerNames = resolveCoverNames(draft, config.occasionId, language);
  const headerLine =
    headerNames.kind === "pair"
      ? `${headerNames.first} & ${headerNames.second}`
      : headerNames.isPlaceholder
        ? null
        : coverNameLine(headerNames);

  return (
    /*
      Every scratch panel on the card reads and writes one reveal state, kept
      for the session under the invitation's code. The editor's previews have
      no code (their invite has no link) and remember nothing.
    */
    <ScratchRevealProvider
      persistKey={invite.url === null ? null : invite.code}
      concealed={concealed}
    >
      {/*
        `overflow-x-clip`, deliberately, and not `overflow-hidden`.

        The horizontal clip is what it always was: motifs are authored to run off
        the sides and be cut by the card's edge, and a long unbroken name has to
        be cut rather than widen the page. What changed is the vertical axis.
        `hidden` makes an element a scroll container on *both* axes, and a sticky
        descendant sticks to the nearest scroll container — so with `hidden` here,
        every pinned band below was sticking to this box, which never scrolls, and
        the decor and the lanterns simply travelled up the screen with the
        content. `clip` clips without creating a scroll container, so those bands
        resolve against the real scrollport: the guest's screen, or the editor's
        phone frame. Nothing escapes sideways, and each layer clips itself.
      */}
      <div
        /*
          On the card's own root rather than left to <html>, which says en-IN on
          every page. A Hindi card inside the English editor is still Hindi, and
          the line breaker, a screen reader's voice and the no-tracking rule in
          globals.css all read the nearest `lang` up the tree.
        */
        lang={copy.lang}
        {...{
          [FIRST_SCREEN_IMAGES]: firstScreenImages.join(" ") || undefined,
          [FIRST_SCREEN_MASKS]: firstScreenMasks.join(" ") || undefined,
        }}
        /*
          `lifafa-card-fluid` is what lets the guest's card fill a tablet or
          laptop screen from 768px up, with its text in a scaled column down the
          middle; see globals.css and lib/cardScale.ts. Below 768px it does
          nothing at all. `lifafa-card-phone` is the same growth on a phone
          wider than 420px, and does nothing outside 421px to 767px.
          `lifafa-card-viewport` lets a screen under 700px tall bring the
          religious opening down a size; see --card-opening in globals.css.
        */
        className={`relative mx-auto w-full max-w-[420px] overflow-x-clip${
          fluid || fillsPhone ? " lifafa-card-phone" : ""
        }${fluid ? " lifafa-card-fluid" : ""}${
          sizing === "viewport" ? " lifafa-card-viewport" : ""
        }`}
        style={{
          ...cssVariables,
          /* Laid by the page under the card and what follows it; see `ground`. */
          backgroundColor: ground === "page" ? undefined : effectiveTheme.background,
          color: effectiveTheme.textPrimary,
          fontFamily: effectiveTheme.fontFamily,
        }}
      >
        {/*
          The royal texture: a damask tile blended onto the card's colour,
          soft-lit on a dark card and multiplied on a light one.

          First in the card and with no z-index, so every other layer — the
          decor, the content column at `z-10`, the border, the butterflies and
          the petals — is a positioned element that comes after it and paints
          over it. Absolute over the whole card rather than fixed or sticky, so
          it scrolls with the paper it is woven into. Its tile, blend and
          opacity are worked out from the card's colour; see royalTextureLayer.
        */}
        {texture !== null && ground === "card" ? (
          <div
            aria-hidden="true"
            {...{ [ROYAL_TEXTURE_ATTRIBUTE]: "" }}
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: `url(${texture.src})`,
              backgroundSize: `${ROYAL_TEXTURE_TILE}px ${ROYAL_TEXTURE_TILE}px`,
              backgroundRepeat: "repeat",
              mixBlendMode: texture.blend,
              opacity: texture.opacity,
            }}
          />
        ) : null}

        {/*
          The sides of a card that fills a laptop screen, first so everything
          else paints over them. Mounts only on the guest's card, and draws
          nothing until the screen is 768px wide.
        */}
        {fluid ? (
          <MarginDecorLayer
            accent={effectiveTheme.accent}
            motion={config.decorMotion}
            motifs={scatterMotifs}
            intensity={config.decorIntensity}
            bandHeight={bandHeight}
            maxAlpha={decorMaxAlpha}
          />
        ) : null}

        <DecorLayer
          accent={effectiveTheme.accent}
          motion={config.decorMotion}
          motifs={scatterMotifs}
          intensity={config.decorIntensity}
          bandHeight={bandHeight}
          maxAlpha={decorMaxAlpha}
          hidden={headOnScreen}
        />

        {/*
          What turns in the two top corners of the first screen. At the top of
          the card rather than pinned to the screen, so it scrolls away with
          that screen, and under the content column, so under everything. The
          dissolve below is told to leave its two corners alone.
        */}
        {slots.topCorners !== null ? (
          <TopCorners
            entry={slots.topCorners}
            accent={effectiveTheme.accent}
            strength={topCornersStrength(lightGround)}
            inset={isPhotoBorder(config.borderStyle)}
          />
        ) : null}

        {/*
          Where "stars" and "geometricStar" are drawn, and the only place either
          one is: they do not hang, they do not divide and they do not frame, so
          before this layer existed a host could switch them on and nothing at all
          appeared. Gated on the tradition exactly as HangingLayer is, and given
          the same measured alpha ceiling as the scattered motifs, because it sits
          behind the same text.
        */}
        {pack !== null ? (
          <CornerLayer
            pack={pack}
            scatterIds={scatterIds}
            enabledOrnaments={ornaments}
            accent={effectiveTheme.accent}
            bandHeight={bandHeight}
            maxAlpha={decorMaxAlpha}
          />
        ) : null}

        {/*
          Mounted only when the tradition has an ornament pack. Not merely handed
          an empty list — the component is absent from the tree entirely on a card
          with no pack, which is the difference between "renders nothing" and
          "cannot render".

          Sits above the fade at `z-[15]`, which is a change of order and a
          deliberate one: the ornaments used to hang behind the text, and text
          crossing them was the collision this release is fixing. Now the text
          dissolves before it arrives and the lanterns are the thing left drawn,
          so they have to be the ones on top. `pointer-events-none` throughout,
          so it can never take a tap or a scroll meant for the card underneath.
        */}
        {pack !== null ? (
          <HangingLayer
            pack={pack}
            enabledOrnaments={ornaments}
            accent={effectiveTheme.accent}
          />
        ) : null}

        {/*
          The border, over every other layer of decor and over the text with it.

          `z-[16]` against the hanging layer's `z-[15]`, because a frame is the
          outermost thing on a piece of stationery: a lantern that swung across
          the border would read as being outside the card. Above the fade as well,
          so the frame keeps full opacity at the very edges where the dissolve is
          strongest. Independent of the tradition — no `isMuslim` gate here,
          unlike the two layers above it — and it returns null on its own when the
          style is "none".

          Outermost of the decor until the butterflies, which are the one thing
          that had to come out in front of it — the note under them says why.
        */}
        {frame ? (
          <BorderFrame
            borderStyle={config.borderStyle}
            accent={effectiveTheme.accent}
            bandHeight={bandHeight}
          />
        ) : null}

        {/*
          The butterflies, if the host asked for any.

          Read through `butterflyStyle` because card_config is a jsonb snapshot
          and three different shapes come back out of it: no key at all on a card
          saved before butterflies existed, `true` or `false` on one saved while
          the field was a switch, and the colour on everything since.

          Gated on the motion style as well as on its own switch. "Motion style:
          None" is two controls above this one in the same panel, and a host who
          has just asked the card to hold still would read four insects flying
          over it as a bug rather than as a second opinion.

          Last of the decor and the only thing above the frame — see the note on
          the layer itself. A butterfly is the nearest thing to the guest, and it
          has to be: it flies over the margin, which is exactly where a
          photographic border paints its flowers, so at any depth below that one
          the flower frames simply swallowed it. It never blocks a tap either —
          the layer is pointer-events-none and shoos from passive listeners.
        */}
        {/*
          The painted scene, over its room in the first screen. Above the
          card's ground and whatever is scattered on it, under what flies and
          under the column, so under the opening's words.
        */}
        {scenePicture !== null ? (
          <SceneScreen
            art={scenePicture}
            dusk={sceneDusk(effectiveTheme.background, effectiveTheme.accent)}
            grounding={sceneGrounding(scenePicture, effectiveTheme.background)}
            /* The colour its template prints it in; the painting's own on every card saved before tones. */
            tone={SCENE_TONES[sceneToneOf(config.sceneTone)]}
            /* The other way round only where its template turned it. */
            mirror={config.sceneMirror === true}
            slot={sceneSlot}
          />
        ) : null}

        {(butterflies !== "none" || leaves) && config.decorMotion !== "none" ? (
          <ButterflyLayer
            style={butterflies}
            /* Butterflies on every card saved before there was another kind. */
            kind={flyingKind(config.flying)}
            /* The same line the cover draws between a light card and a dark one. */
            onLight={relativeLuminance(effectiveTheme.background) > 0.4}
            leaves={leaves}
            /* Green on every card saved before there was a choice of leaf. */
            nature={natureKind(config.nature)}
            intensity={config.decorIntensity}
            bandHeight={bandHeight}
            /*
              While the opening is the screen being read, what flies goes
              behind its words: back to front the card is its ground, the
              scene, what flies, the opening's words, then the border and
              what hangs. Everywhere else it is the nearest thing to the
              guest, as it was. Behind the words it is not drawn at all: a
              piece fades out while it is over them (lib/openingKeepOut.ts).
            */
            behindWords={headOnScreen}
          />
        ) : null}

        {/*
          The flower petals, beside the butterflies and at their depth.

          Keyed on the choice and the flower, so a host who picks either in the
          editor sees the shower play again rather than only on the first load. The steady fall
          is gated on the motion style the way the butterflies are; the shower on
          opening is not, because it is the moment the card opens rather than the
          card's movement, and it is over in a few seconds either way.
        */}
        {petals !== "none" ? (
          <PetalLayer
            key={`${petals}-${petalFlower}`}
            flower={petalFlower}
            burst={petalsBurst(petals)}
            fall={petalsFall(petals) && config.decorMotion !== "none"}
            intensity={config.decorIntensity}
            bandHeight={bandHeight}
            behindWords={headOnScreen}
          />
        ) : null}

        {/*
          The dissolve at the top and bottom of the screen.

          Ordered deliberately: this is `z-[12]`, the content column below it at
          `z-10`, and the hanging ornaments and the border above it at `z-[15]`
          and `z-[16]`. A layer fades what is painted beneath it and nothing
          above, so that ordering is the whole specification — text dissolves, the
          lanterns it is dissolving to avoid stay at full opacity, and so does the
          frame.
        */}
        <ScrollFade
          background={effectiveTheme.background}
          texture={texture}
          hangingBand={hangingBand}
          bandHeight={bandHeight}
          spareTopCorners={
            slots.topCorners !== null
              ? topCornersHole(isPhotoBorder(config.borderStyle))
              : null
          }
          /* Cleared by where the opening's words start, so its first line is not thinned. */
          ramp={openingHasScene ? OPENING_UNDER_DECOR : undefined}
        />

        {/*
          The names, pinned once the opening screen has been scrolled past.
          Above every layer of decor, the border and the hanging ornaments
          included: it is a band across the top of the screen, and a garland
          drawn over the names would be the thing it exists to prevent.
        */}
        {headerLine !== null ? (
          <NamesHeader
            names={headerLine}
            background={effectiveTheme.background}
            texture={texture}
            /* The names: the Primary on a card with a text pair, the accent as before on one without. */
            accent={textRoles(effectiveTheme).heading}
            rule={`${effectiveTheme.accent}40`}
            clearMusic={(config.musicUrl ?? null) !== null}
          />
        ) : null}

        {/*
          The music button, in the top right of the reading column. A row of no
          height that sticks to the top of the scrollport, so it pushes nothing
          down a pixel, and nothing at all when the host pasted no link, which
          is most cards.

          Out here rather than inside the column below, and after the names
          header, because it has to be drawn over that band: the column is a
          layer of its own beneath the decor, and a button in it would sit
          under the band's blur. It is still laid out as the column is — the
          same class and the same side inset — so it is where it always was.

          `?? null` because card_config is a jsonb snapshot: a card saved before
          this field existed has no key here, and `undefined` is not a value
          MusicToggle should have to know about.
        */}
        {(config.musicUrl ?? null) !== null ? (
          <div
            className="lifafa-card-content pointer-events-none sticky top-3 z-20 h-0"
            style={{
              paddingInline: `calc(${cardPx(contentSideInset)} * var(--card-side-inset, 1))`,
            }}
          >
            <MusicToggle
              musicUrl={config.musicUrl ?? null}
              accent={effectiveTheme.accent}
              surface={effectiveTheme.surface}
              language={language}
            />
          </div>
        ) : null}

        {/* Content rides above the decor layer. */}
        {/*
          `lifafa-card-content` is the reading column a fluid card centres at
          its scaled width. The side inset is multiplied by --card-side-inset,
          which a fluid card sets to 0 from 768px up: its border is at the edge of
          the screen by then, nowhere near the text.
        */}
        <div
          className="lifafa-card-content relative z-10"
          style={
            {
              paddingInline: `calc(${cardPx(contentSideInset)} * var(--card-side-inset, 1))`,
              /* How far in from the card's edge the column is: a names frame keeps its distance from that edge by it. */
              "--card-content-inset": `calc(${cardPx(contentSideInset)} * var(--card-side-inset, 1))`,
            } as CSSProperties
          }
        >
          {/*
            Dividers are driven off `visible`, never off `config.blocks`: an
            index > 0 test on the filtered list is what guarantees no divider can
            appear before the first rendered section, after the last, or beside a
            section that returned null. A section that hides itself is absent from
            this list, so its divider is absent with it.
          */}
          {visible.map((block, index) => {
            /* Whether the first screen is a section and not the opening, and has the scene under it. */
            const sceneAfterFirstSection =
              scenePicture !== null &&
              !(
                visible[0]?.kind === "builtin" &&
                visible[0].id === "cover" &&
                (hasBlessing || calligraphy.length > 0)
              );

            /*
              At most one panel per card, and only over a built-in section: the
              target names "date", "venue" or "countdown", none of which a custom
              block can ever be. A card with the target set to a section the host
              has since switched off simply has no panel, because that section is
              not in `visible` at all.
            */
            const isHidden =
              block.kind === "builtin" &&
              block.id === hiddenSection &&
              panelLabel !== null;

            /*
              Built here and handed to the section, which decides which of its own
              lines go behind it. The canvas is where the palette, the audience
              and the chosen target are all in scope at once, and the section is
              where the content is — so this is the object those two meet in.
            */
            const scratch: ScratchConfig | null =
              isHidden && panelLabel !== null
                ? {
                    accent: effectiveTheme.accent,
                    surface: effectiveTheme.surface,
                    label: panelLabel,
                    phrases: copy.scratch,
                    /* The host edits; the guest scratches. */
                    preCleared: isHostPreview,
                    /* One secret wherever it is hidden; see ScratchReveal.tsx. */
                    target: scratchTarget === "none" ? undefined : scratchTarget,
                    /* The section's own panel is the framed one; see FramedScratch. */
                    frame: scratchFrameOf(config.scratchFrame),
                    petals: BURST_PIECES[petalFlower].map((piece) => piece.src),
                  }
                : null;

            /*
              The calligraphy and dua head the cover, so they are anchored to the
              cover block rather than to the top of the card. The host can reorder
              sections, and a blessing left pinned to position zero would end up
              introducing the venue.

              Never the same block as `isHidden` above: the scratch target names
              "date", "venue" or "countdown" and can never name the cover, so a
              blessing is never hidden behind a panel a guest has to scratch.
            */
            const isCover = block.kind === "builtin" && block.id === "cover";
            const hasHead = isCover && (hasBlessing || calligraphy.length > 0);

            /*
              The screen a guest lands on: the blessing, when the card opens with
              one, and otherwise this block's own section. Only that screen is
              lifted and floored; everything after it is spaced as it always was.
            */
            const sectionIsFirstScreen = index === 0 && !hasHead;
            const headIsFirstScreen = index === 0 && hasHead;
            /*
              The opening carries the scene: under its last line, and on into
              the names' screen, so it is as tall as it comes to and nothing
              is drawn between the two.
            */
            const sceneInHead = headIsFirstScreen && scenePicture !== null;

            /*
              "You are invited" opens the first screen and no other: above the
              calligraphy or the sacred line where the card has an opening, and
              above the names where the names are what the guest lands on. A
              card whose host moved another section to the top has neither
              there, and goes without.
            */
            const invitedHeading =
              index === 0 && isCover && invitedHeadingOn(config.invitedHeading) ? (
                <InvitedHeading language={language} theme={effectiveTheme} />
              ) : null;

            const section = renderBlock(
              block,
              draft,
              effectiveTheme,
              sectionIsFirstScreen ? sectionFirstScreenBox : minHeight,
              sectionIsFirstScreen ? firstScreenPad : sectionPad,
              config.occasionId,
              scratch,
              dateScratch,
              invite,
              language,
              isCover ? coverDecor : null,
              concealed === "venue",
              /* Maroon velvet on a dark card, ivory on a light one. */
              dateReveal === "scroll"
                ? scrollArtFor(effectiveTheme.background)
                : null,
              {
                traditionId: config.traditionId,
                illustration: coupleIllustrationOn(config.coupleIllustration),
                photos: couplePhotosOf(config),
              },
              venueArt(venueIllustrationOf(config.venueIllustration)),
              hasDateScreen,
              sectionIsFirstScreen ? firstScreenPad : headPadTop,
              sectionIsFirstScreen ? invitedHeading : null,
              tear,
              /* The names' screen under a scene starts where the painting ends. */
              isCover && sceneInHead,
            );

            const head =
hasHead ? (
                /*
                  A screen of its own, not a header sitting on top of the names.

                  It used to be a block of whatever height the Arabic came to,
                  stacked above the cover with a single top inset, which put it in
                  the top band of the screen — inside the dissolve, so the first
                  thing a guest read was a blurred Bismillah, with the names
                  already crowding in underneath.

                  Given the same `minHeight` and the same symmetric padding every
                  section gets, it becomes what it should have been all along: one
                  swipe that shows the blessing, centred, at full strength and
                  clear of both the ornaments and the fade, and a second swipe that
                  brings the names up whole. Same rule as the rest of the card —
                  one screen, one thing.
                */
                /*
                  As the first screen it stops FIRST_SCREEN_PEEK short of the
                  phone and keeps almost nothing under its content, so the
                  divider after it shows above the cue. Set a step tighter
                  there too: the full opening, lanterns and all, is the tallest
                  first screen the card has, and on a 360x740 phone those 8px
                  are what keep the divider clear of the cue.
                */
                <div
                  ref={headRef}
                  /* The block of words nothing floating is drawn over; see lib/openingKeepOut.ts. */
                  {...{ [OPENING_TEXT_ATTRIBUTE]: "" }}
                  {...(headIsFirstScreen
                    ? { [FIRST_SCREEN_ATTRIBUTE]: sceneInHead ? FIRST_SCREEN_OPEN : "" }
                    : null)}
                  className={`relative flex flex-col items-center px-7 text-center ${
                    sceneInHead ? "lifafa-opening-scene" : ""
                  } ${
                    headIsFirstScreen ? "gap-3" : "gap-4"
                  } ${
                    /*
                      From the top of its space on the opening screen, for a
                      pack that composes its block that way — the padding above
                      already clears the border and the fade.
                    */
                    sceneInHead
                      ? /*
                          Over a scene the words start where the padding puts
                          them, a set step under the top decor, on every
                          screen. Room to spare is between them and the
                          painting, which ends at the foot of the screen; see
                          `lifafa-scene-spare`.
                        */
                        "justify-start"
                      : headIsFirstScreen && pack?.cardHead?.alignTop === true
                        ? "justify-start"
                        : "justify-center"
                  }`}
                  style={
                    sceneInHead
                      ? ({
                          /*
                            A screen exactly, where the words and the painting
                            from its hill line down fit in one, and as much
                            taller as they come to where they do not. Nothing
                            under the painting, so its fade ends where the
                            names' screen starts.
                          */
                          "--opening-screen": openingScreen,
                          paddingTop: openingPadTop,
                          paddingBottom: 0,
                        } as CSSProperties)
                      : headIsFirstScreen
                      ? {
                          minHeight: firstScreenBox,
                          /*
                            Comes down with the ornaments and the dissolve on a
                            short screen, which is what --card-opening scales;
                            never above a border's own clearance, which does not.
                          */
                          paddingTop: `max(${cardPx(clearance.y)}, ${cardPx(headPadTop)} * var(--card-opening, 1))`,
                          paddingBottom: cardPx(FIRST_SCREEN_FOOT),
                        }
                      : {
                          minHeight,
                          paddingTop: cardPx(headPadTop),
                          paddingBottom: cardPx(headPadBottom),
                        }
                  }
                >
                  {/*
                    Above the sacred line, because it opens what follows rather
                    than sitting beside it: a card that carries both reads
                    Bismillah, then the dua, which is the order they are said in.

                    `className` rather than `size`, so the width is the column's
                    and not a number chosen here — calligraphy is the only
                    ornament that spans the card rather than being placed on it.
                    Which of its two inks it uses is decided from the card's own
                    background; see lib/calligraphy.ts.

                    Wider than the column by 16px a side, into the screen's own
                    28px padding. Every piece ends in a hairline rule and a
                    diamond, so the extra width is almost all lettering, and a
                    line that is read should not be the narrowest thing on the
                    card. Under a flower border it still keeps clear of the
                    flowers, which the column already stands 20px off. Capped at
                    20 card-rem for a card with no border, where the Bismillah —
                    lettering to its very edges — would otherwise run nearly to
                    the edges of the card.

                    NEVER TALLER THAN 22% OF THE SCREEN, on every tradition's
                    card, so the heading, the piece and the sacred line share
                    the opening the same way whatever the piece's shape. Held
                    by its width, which is that height times the piece's own
                    proportions: the piece is a box of its own shape filled
                    with ink, and a height laid on it would only squash it.
                  */}
                  {/* The card's own picture, where Lifafa set one: first, above everything. */}
                  {topImage !== null ? (
                    <img
                      src={topImage.src}
                      alt={topImage.alt}
                      decoding="async"
                      className="mx-auto block h-auto"
                      style={{ width: cardPx(topImage.width), maxWidth: "40%" }}
                    />
                  ) : null}

                  {topGreeting !== null ? (
                    <p
                      lang={topGreeting.lang.length > 0 ? topGreeting.lang : undefined}
                      className="mx-auto max-w-full text-center text-balance"
                      style={{
                        color: textRoles(effectiveTheme).heading,
                        fontSize: cardPx(18),
                        lineHeight: 1.5,
                      }}
                    >
                      {topGreeting.text}
                    </p>
                  ) : null}

                  {headIsFirstScreen ? invitedHeading : null}

                  {calligraphy.map((panel) => (
                    <panel.Component
                      key={panel.id}
                      instanceId={`cover-calligraphy-${panel.id}`}
                      /*
                        Under 390px, on a first screen that also carries "You
                        are invited", the piece is drawn at 85% of its width.
                        The heading is a line and a gap more on the tallest
                        screen the card has, and on a 360px phone that was
                        enough to put the divider under the scroll cue. 15% is
                        the most it gives up, and only there: the lettering is
                        still the widest thing on the screen.
                      */
                      className={`-mx-4 block h-auto w-[calc(100%+2rem)] ${
                        headIsFirstScreen && invitedHeading !== null
                          ? "max-[389px]:w-[calc((100%+2rem)*0.85)]"
                          : ""
                      }`}
                      /*
                        Which of the two plain inks it is filled with: soft
                        black on a light card, warm white on a dark one. Never
                        the accent; see CALLIGRAPHY_INK.
                      */
                      ground={calligraphyGround(effectiveTheme.background)}
                      style={{
                        maxWidth: `min(calc(20 * var(--card-rem, 1rem) * var(--card-opening, 1)), ${calligraphyMaxWidth(sizing, frameHeight, panel.aspect)})`,
                      }}
                    />
                  ))}

                  {blessing !== null && pack !== null ? (
                    <SacredLine
                      entry={blessing}
                      pack={pack}
                      theme={effectiveTheme}
                      sizeClass="text-[length:max(0.9375rem,calc(1.375rem*var(--card-opening-text,1)))] leading-[2.1] sm:text-[length:max(calc(0.9375*var(--card-rem,1rem)),calc(1.5*var(--card-rem,1rem)*var(--card-opening-text,1)))]"
                    />
                  ) : null}

                  {/*
                    Last, so straight under whatever the opening ends in: the
                    sacred line, or the calligraphy where there is none.
                  */}
                  {sceneInHead ? <div aria-hidden="true" className="lifafa-scene-spare" /> : null}
                  {sceneInHead ? sceneAt(SCENE_IN_OPENING) : null}
                </div>
              ) : null;

            const covered = (
              <>
                {head}
                {/*
                  The opening and the names are one block, and so had no rule
                  between them. On the first screen they get one: it is the top
                  of the next screen, showing above the cue, and the one thing
                  on the opening that says the card goes on. Not under a
                  scene: the painting fades out into the names' screen, and a
                  rule across that would be the line it is there to avoid.
                */}
                {headIsFirstScreen && !sceneInHead ? divider("head", false) : null}
                {/*
                  Under an opening the names are the second screen: their
                  pictures wait for a guest's cover. See CoverHoldContext.
                */}
                <BelowFirstScreenContext value={index > 0 || headIsFirstScreen}>
                  {section}
                  {blockKey(block) === calendarAnchor && !hasDateScreen && !still
                    ? saveTheDate
                    : null}
                </BelowFirstScreenContext>
              </>
            );

            const framed =
              isCover && useArch ? (
                /*
                  The arch frames the cover rather than replacing anything: an
                  outline behind the content, inset from the card's edges, with
                  the content column drawn on top of it. Stretched with
                  preserveAspectRatio="none" because a frame has to match the
                  box it frames, and held well under half opacity so a name set
                  over a jamb still carries.

                  As a first screen it is as short as any other, and the arch
                  comes down with it — see FIRST_SCREEN_PEEK.
                */
                <div className="relative">
                  <archOrnament.Component
                    instanceId="cover-frame"
                    className="pointer-events-none absolute bottom-0"
                    preserveAspectRatio="none"
                    /*
                      Drawn at roughly 3.4x here, which would turn the authored
                      2 unit line into a 7px band. 0.5 lands back at the ~1.7px
                      the rest of the card's line work is set in.
                    */
                    strokeWidth={0.5}
                    style={{
                      color: effectiveTheme.accent,
                      opacity: 0.38,
                      left: cardPx(archInsetX),
                      right: cardPx(archInsetX),
                      top: cardPx(archInsetTop),
                    }}
                  />
                  <div className="relative">{covered}</div>
                </div>
              ) : (
                covered
              );

            return (
              <Fragment key={blockKey(block)}>
                {/*
                  No rule under a scene: it fades out into the section after it.
                  Held with what is below the first screen (CoverHoldContext),
                  except the rule straight under a first screen that is a
                  section, which shows above the cue.
                */}
                <BelowFirstScreenContext value={index > 1 || (index === 1 && opensWithHead)}>
                  {index > 0 && !(index === 1 && sceneAfterFirstSection)
                    ? divider(String(index))
                    : null}
                </BelowFirstScreenContext>
                <BelowFirstScreenContext value={index > 0}>

                {/*
                  Two ways a block can be drawn now that the scratch panel has
                  moved inside the sections. It used to be three, with a panel
                  wrapped around the whole block here — which is precisely what
                  made it a screen-tall slab rather than a sticker over the words.
                  A block that is hidden is still drawn exactly like any other
                  from out here; the section it renders has already put the panel
                  over the lines that need it.
                */}
                {sectionIsFirstScreen ? (
                  /*
                    What the cue scrolls past when it is tapped, and the one place
                    the card's line stagger is switched off.

                    THE FIRST SCREEN ARRIVES IN ONE PIECE. Every other section
                    sets its lines down one after another as the guest scrolls to
                    it, which is the card being read. The first screen is the card
                    being opened: a printed invitation does not typeset itself in
                    front of the person holding it, and names that arrived a word
                    at a time were the last of what made opening one feel like a
                    page loading. So its lines rise together, under the cover as
                    it leaves them — see `revealAt` in types/coverAnimation.ts.
                  */
                  <div
                    {...{
                      [FIRST_SCREEN_ATTRIBUTE]: scenePicture !== null ? FIRST_SCREEN_OPEN : "",
                    }}
                    style={{ "--card-line-stagger": "0ms" } as CSSProperties}
                  >
                    {framed}
                  </div>
                ) : (
                  framed
                )}

                {/*
                  On a card with no opening before its first section the
                  scene follows that section, pulled up under its foot the
                  same way.
                */}
                {sectionIsFirstScreen ? sceneAt(SCENE_IN_COLUMN) : null}

                {/*
                  Said only in the editor, and only under the panel it describes:
                  the host is looking at an uncovered section and would otherwise
                  have no way to tell that their guests will not be.

                  In English whatever the card is written in, and tagged so: it
                  is the editor talking to the host, not the card to a guest.
                */}
                {isHidden && isHostPreview ? (
                  <p
                    lang="en-IN"
                    className="px-7 pb-6 text-center text-xs"
                    style={{ color: effectiveTheme.textMuted }}
                  >
                    Guests will need to scratch this.
                  </p>
                ) : null}

                {/* The same, for a date under its strip of paper. */}
                {dateTorn && isHostPreview && block.kind === "builtin" && block.id === "details" ? (
                  <p
                    lang="en-IN"
                    className="px-7 pb-6 text-center text-xs"
                    style={{ color: effectiveTheme.textMuted }}
                  >
                    Guests will swipe a strip of paper off this.
                  </p>
                ) : null}
                </BelowFirstScreenContext>
              </Fragment>
            );
          })}

          {/*
            After the last section rather than inside one.

            The weather belongs to the whole invitation, not to the venue block or
            the date block, and pinning it inside either would mean a host who
            switched that section off silently lost it. It is also the one thing
            on the card that is not the host's own words, so it reads better as a
            footnote under the card than as a screen of its own in the middle.
          */}
          {weather !== null ? (
            <WeatherPanel
              weather={weather}
              themeId={weatherTheme}
              theme={effectiveTheme}
              draft={draft}
              language={language}
            />
          ) : null}

          {/* The closing words, at the card's end where nothing follows it; see `closingNote`. */}
          {closingNote === "card" ? (
            <ThankYouNote
              draft={draft}
              theme={effectiveTheme}
              language={language}
              placement="card"
              borderStyle={config.borderStyle}
            />
          ) : null}
        </div>
      </div>
    </ScratchRevealProvider>
  );
}
