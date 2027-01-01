import type { CardBlock } from "@/types/customSection";
import type { ThemeId } from "@/types/event";
import type { OccasionId, TraditionId } from "@/types/occasion";
import type { OrnamentConfig } from "@/types/ornament";
import type { CardStyle } from "@/types/style";

export type CardSectionId =
  | "cover"
  | "family"
  | "details"
  | "countdown"
  | "venue"
  | "timeline"
  | "contact"
  | "message";

/**
 * How the scattered motifs move.
 *
 * "roam" is the odd one out and costs the most: the other three travel a short
 * fixed path and repeat, while a roaming shape wanders through several offsets
 * across a large area over half a minute. DecorLayer caps how many of those it
 * will draw for exactly that reason.
 */
export type DecorMotion = "float" | "fall" | "drift" | "roam" | "none";

/** How much decoration the canvas scatters. */
export type DecorIntensity = "subtle" | "normal" | "lively";

/**
 * The decorative frame drawn around the card's edges.
 *
 * Independent of `traditionId` on purpose, and the only decor on the card that
 * is: an ornament pack says something about whose wedding this is, whereas a
 * border is a piece of stationery. Every style is offered on every card.
 *
 * "none" is the default and is a real member rather than a null, so the card
 * never has to distinguish "no border chosen" from "border turned off".
 *
 * The photographic styles are the odd ones out — see PhotoBorderStyle.
 */
export type CardBorderStyle =
  | "none"
  | "floralVine"
  | "cornerSprigs"
  | "geometricRule"
  | "scallopedFrame"
  | "hangingGarland"
  | PhotoBorderStyle;

/**
 * The borders that are photographs rather than line art.
 *
 * Named as their own union because almost everything downstream wants to ask
 * the question: they are placed as a nine-slice instead of being drawn from a
 * path table, they take no spec, tile or corner piece, and they are the only
 * borders the card's text has to stand clear of on both axes. Everything that
 * follows from being one — where each is cut, how far the names stand off it,
 * how it is scaled — lives in lib/flowerFrame.ts.
 *
 * "flowerBackground" is spelt for the whole family rather than for its own
 * colour because it shipped alone, before there was a family, and the id is
 * written into every card saved since.
 */
export type PhotoBorderStyle =
  | "flowerBackground"
  | "flowerGold"
  | "flowerPurple"
  | "flowerRed"
  | "flowerRuby"
  | "flowerCrimson"
  | "flowerBlue"
  | "flowerBlush"
  | "flowerIvory"
  | "flowerPearl"
  | "flowerNoir"
  | "flowerRosegold";

/**
 * The butterflies a host can put on their card.
 *
 * "none" is a real member rather than a null, the way it is for the border, so
 * the card never has to tell "no butterflies chosen" from "butterflies turned
 * off". "mixed" flies all three, cycled across the flight table.
 */
export type ButterflyStyle = "none" | "red" | "yellow" | "purple" | "mixed";

/** The three colours, without the two words that are not colours. */
export type ButterflyColour = Exclude<ButterflyStyle, "none" | "mixed">;

/**
 * What flies in the card's margins, when anything does.
 *
 * The kind only. Whether the flying layer is on at all is still `butterflies`
 * on the card, as it was before there was more than one kind, and that field
 * is also the colour when the kind is butterflies. See `flyingKind` in
 * lib/butterflies.ts, and AVAILABLE_FLYING there for which of these a card
 * can have yet.
 */
export type FlyingKind =
  | "butterflies"
  | "lovebirds"
  | "dragonflies"
  | "hearts"
  | "fireflies";

/**
 * What drifts in the card's margins, when anything does.
 *
 * The kind only, as above: whether the layer is on is still `leaves` on the
 * card. See `natureKind` and AVAILABLE_NATURE in lib/butterflies.ts.
 */
export type NatureKind =
  | "greenLeaves"
  | "goldLeaves"
  | "autumnLeaves"
  | "dandelion"
  | "feathers";

/**
 * Whether, and how, rose petals come down on the card.
 *
 * "open" is a single shower at the moment the card opens — as the cover hands
 * over, or as the page loads on a card without one — that falls away and is
 * gone within a few seconds. "fall" is a steady fall in the side margins for as
 * long as the card is open. "both" is the two together.
 */
export type PetalStyle = "none" | "open" | "fall" | "both";

/**
 * Which flower the petals are: the rose they always were, one of three more,
 * or a mixture. The mode above is when they come down; this is what does.
 *
 * Cherry blossom and confetti are named here ahead of their artwork; see
 * AVAILABLE_FLOWERS in lib/petals.ts for which a card can have yet.
 */
export type PetalFlower =
  | "rose"
  | "marigold"
  | "mogra"
  | "lotus"
  | "mixed"
  | "cherryBlossom"
  | "confetti";

/**
 * Which section, if any, a guest has to scratch open before they can read it.
 *
 * At most one. Two scratch panels on a single card turn an ornament into a
 * chore, and a guest who gives up on the second one never reaches the RSVP.
 */
export type ScratchTarget = "none" | "date" | "venue" | "countdown";

/**
 * How the date arrives on its own screen: on a royal scroll that unrolls,
 * behind a scratch panel, under a strip of paper the guest tears off, or
 * simply there. Only ever one of the four: the scroll has no scratch layer,
 * and a card whose date is torn open has no scratch panel anywhere. See
 * lib/royalScroll.ts and lib/tearReveal.ts.
 */
export type DateReveal = "scroll" | "scratch" | "tear" | "simple";

/**
 * The painted scene on the card's first screen, or off.
 * See lib/scene.ts.
 */
export type Scene = "lakePalace" | "palaceGarden" | "valleyTree" | "off";

/**
 * The colour the scene's painting is printed in: its own, or leaned toward
 * rose, old gold or jade by a fixed filter, so two cards that share a
 * painting do not share its look. See SCENE_TONES in lib/scene.ts.
 */
export type SceneTone = "natural" | "rose" | "gold" | "jade";

/** The painting of the place above the venue's name, or none. See lib/venueIllustration.ts. */
export type VenueIllustration = "none" | "garden" | "banquet";

/**
 * Which cloth the royal texture is woven as: the damask every card with the
 * texture had before there was a choice, a paisley, or a jaal, the trellis of
 * flowers. See lib/royalTexture.ts.
 */
export type RoyalTexturePattern = "damask" | "paisley" | "jaal";

/** The frame of roses a scratch panel is drawn in. See lib/cardDecor.ts. */
export type ScratchFrame = "oval" | "rect";

/**
 * The frame the names are set in, on the names' screen of a card whose pack
 * sets them in one (a Hindu card). See lib/namesFrame.ts.
 */
export type NamesFrame = "jharokha" | "lotus" | "paisley" | "varmala";

/** The garland drawn between two sections of the card, or none. See lib/cardDecor.ts. */
export type DividerStyle = "rose" | "marigold" | "mogra" | "none";

/**
 * The language the card writes its own words in.
 *
 * Only the words the card supplies: the headings, the placeholders, the date,
 * the countdown's units, the calendar buttons, the cover's prompt and the reply
 * form. What the host types — the names, the venue, the note — is theirs and is
 * shown exactly as typed, in whatever script they typed it in.
 *
 * A two letter code rather than a locale, because it is written into every card
 * saved from now on and a card has one language, not a region. Where a locale
 * is needed, lib/cardLanguage.ts derives it.
 */
export type CardLanguage = "en" | "hi";

/**
 * Who the card is being drawn for.
 *
 * The guest's card is the live one. The editor's inline preview repaints on
 * every keystroke, so anything a guest has to *do* — the scratch panel — is
 * rendered there already satisfied: the host is shown what exists rather than
 * asked to re-earn it each time they fix a typo. The full screen preview counts
 * as "guest", because its whole promise is that it behaves like the real thing.
 */
export type CardAudience = "guest" | "host-preview";

/**
 * How tall a section should be.
 *
 * "viewport" sizes against the guest's screen. "frame" sizes against the fixed
 * preview frame in the editor, so the host sees the same proportions a guest
 * would rather than sections that overflow the frame on a desktop monitor.
 */
export type CardSizing = "viewport" | "frame";

export interface CardConfig {
  /**
   * The template the card is drawn with, by its id in templates/registry.ts.
   * Stored only when it is not Classic: absent, and on every card saved before
   * there were templates, it is Classic. Read it through `getTemplate`, which
   * also turns an id this build does not know into Classic.
   */
  templateId?: string;
  /**
   * Whether the card was made in the step-by-step wizard: stored as "wizard"
   * on every card made there, and absent on every card made before it in the
   * tabbed editor, since retired. Every card is now changed in the wizard;
   * on one without the mark an occasion click keeps the card's own palette
   * and motion. Nothing that draws a card reads it.
   */
  editor?: "wizard";
  themeId: ThemeId;
  /**
   * A link to an audio file the guest may choose to play, or null.
   *
   * A URL and not an upload. Hosting audio and clearing music rights are both
   * out of scope for this step: the first needs storage, a size cap and a
   * scanner, and the second is a question about somebody else's copyright that
   * a form field cannot answer. So the host brings their own link and the note
   * under the field says whose responsibility that is.
   *
   * Null on every card saved before this existed, and absent from those rows
   * entirely — CardCanvas reads it with `?? null` for that reason. Nothing ever
   * plays without a tap; see components/card/MusicToggle.tsx.
   */
  musicUrl: string | null;
  /**
   * A song of its own for one of the card's links (lib/inviteLinks.ts), by the
   * link's code: an address, as musicUrl is, for a family that sends a link
   * per function and wants to tell them apart by ear. A link not named here
   * plays the card's song. Set per card by Lifafa, never by the editor, and
   * carried across a save like `customCss`. Read by eventForLink, which takes
   * it out again: no guest is sent another link's code.
   */
  linkMusic?: Readonly<Record<string, string>>;
  /**
   * The card's background music, chosen in step 3: "design" (its design's
   * music, which every new card starts on), "off", or a library track's id
   * (lib/bgm.ts). "off" silences the host's own song too; otherwise that song
   * wins.
   *
   * Absent on every card made before there was a library, and those keep
   * exactly what they had: their own song, or silence. Written only when it is
   * chosen, so opening an older card is not an edit to it. Read it through
   * cardMusicUrl in lib/bgm.ts, never directly.
   */
  bgm?: string;
  /** Ordered — the canvas renders blocks in exactly this sequence. */
  blocks: readonly CardBlock[];
  decorMotion: DecorMotion;
  decorIntensity: DecorIntensity;
  /**
   * Which butterflies, if any, fly in the card's margins.
   *
   * Their own field rather than another motif in the scatter, because they are
   * a photograph: the scatter is line art held under a contrast ceiling so text
   * can be read through it, and a full colour insect at that alpha is a smudge.
   * components/card/decor/ButterflyLayer.tsx is where that leads.
   *
   * Not a boolean, although it was one for an afternoon. A host picking
   * butterflies is picking a colour — the card already has a palette, and three
   * colours of insect arriving unasked is a decision made for them. "mixed" is
   * still there for the host who wants all three; it is one of the choices
   * rather than the only behaviour.
   *
   * Read through `butterflyStyle` in lib/butterflies.ts, never directly: cards
   * saved before this existed carry no key at all, and cards saved during that
   * afternoon carry `true` or `false`.
   */
  butterflies: ButterflyStyle;
  /**
   * Whether leaves drift in the margins.
   *
   * Rode the butterfly switch until hosts asked for one without the other.
   * Absent from every card saved before then, and on those cards the leaves
   * came with the butterflies — so read it through `leavesOn` in
   * lib/butterflies.ts, which gives such a card exactly what it had.
   */
  leaves: boolean;
  /**
   * Which kind flies, while `butterflies` says anything does. Optional, and
   * absent from every card saved before there was a second kind: those flew
   * butterflies, which is what `flyingKind` in lib/butterflies.ts reads a
   * missing key as.
   */
  flying?: FlyingKind;
  /**
   * Which kind drifts, while `leaves` says anything does. Absent from every
   * card saved before there was a second kind, all of which had the green
   * leaf: read through `natureKind` in lib/butterflies.ts.
   */
  nature?: NatureKind;
  /**
   * Flower petals: a shower when the card opens, a steady fall in the margins,
   * both, or none. Absent from older cards; read through `petalStyle` in
   * lib/petals.ts, which turns a missing key into "none".
   */
  petals: PetalStyle;
  /**
   * Which flower `petals` brings. Absent from every card saved before there
   * was a choice, all of which had rose petals — so read it through
   * `petalFlowerType` in lib/petals.ts, which turns a missing key into "rose".
   */
  petalFlower: PetalFlower;
  occasionId: OccasionId;
  traditionId: TraditionId;
  /**
   * Which language the card writes its own words in.
   *
   * Absent from every card saved before Hindi existed, which is every one of
   * them so far. toStoredEvent and the editor both read it through
   * `cardLanguage` in lib/cardLanguage.ts, which turns a missing or unknown
   * value into English — exactly what those cards have always been.
   */
  language: CardLanguage;
  /**
   * Whether the reply form follows the card.
   *
   * The only way a host collects replies, and not every host wants to: a card
   * sent to share the date, or to people who will be counted some other way,
   * is better without a form asking them a question nobody is reading the
   * answers to.
   *
   * Absent from every card saved before the switch existed, and those cards
   * all had a form, so a missing key means on. Read through `rsvpEnabled` in
   * lib/cardSections.ts, never with a truthiness test.
   */
  rsvpEnabled: boolean;
  /** Which section sits behind a scratch panel, if any. */
  scratchTarget: ScratchTarget;
  /**
   * Whether "Meet the Couple" carries the tradition's two figures. Stored only
   * as `false`, by a host who turned them off: absent, and on every card saved
   * before the switch, the figures are shown. Read it through
   * `coupleIllustrationOn` in lib/coupleCard.ts.
   */
  coupleIllustration?: boolean;
  /**
   * Whether the first screen opens with the small "You are invited" heading.
   * Stored only as `false`, by a host who turned it off: absent, and on every
   * card saved before the switch, the heading is shown. Read it through
   * `invitedHeadingOn` in lib/cardSections.ts.
   */
  invitedHeading?: boolean;
  /**
   * The painting above the venue's name. Stored only once a host picks one:
   * absent, and on every card saved before there was a choice, there is none.
   * Read it through `venueIllustrationOf` in lib/venueIllustration.ts.
   */
  venueIllustration?: VenueIllustration;
  /**
   * The painted scene on the card's first screen. Stored
   * only when it is not the palace garden: absent, and on every card saved
   * before there were scenes, it is the palace garden. A card saved with one
   * of the first three scenes still holds its old name here. Read it through
   * `sceneOf` in lib/scene.ts, which knows them.
   */
  scene?: Scene;
  /**
   * The colour the scene is printed in. Stored only when it is not the
   * painting's own: absent, and on every card saved before there were tones,
   * the painting is as it was painted. Set by a card's template. Read it
   * through `sceneToneOf` in lib/scene.ts.
   */
  sceneTone?: SceneTone;
  /**
   * Whether the scene is printed the other way round, left to right. Stored
   * only as `true`, by a template: absent, and on every card saved before,
   * the painting is as it was painted.
   */
  sceneMirror?: true;
  /**
   * Whether the damask is woven into the card's ground. Stored only as `true`:
   * absent, and on every card saved before the texture existed, there is none.
   * Read it through `royalTextureOn` in lib/royalTexture.ts.
   */
  royalTexture?: boolean;
  /**
   * Which pattern the texture is, while `royalTexture` says there is one.
   * Stored only when it is not the damask: absent, and on every card saved
   * before there was a choice, it is the damask. Read it through
   * `royalTexturePatternOf` in lib/royalTexture.ts.
   */
  royalTexturePattern?: RoyalTexturePattern;
  /**
   * The reveal on the date's screen.
   *
   * Absent from every card saved before there was a choice. Read it through
   * `dateRevealOf` in lib/royalScroll.ts, which gives such a card what it has
   * always shown: the scratch panel if its date was behind one, the plain date
   * if not.
   */
  dateReveal?: DateReveal;
  /**
   * The shape of the frame the scratch panel is drawn in.
   *
   * Absent from every card saved before there was a choice. Read it through
   * `scratchFrameOf` in lib/cardDecor.ts, which turns a missing key into the
   * oval.
   */
  scratchFrame?: ScratchFrame;
  /**
   * The garland between two sections.
   *
   * Absent until a host chooses one, and absent means "this card's
   * tradition's own": read it through `dividerStyleOf` in lib/cardDecor.ts.
   */
  divider?: DividerStyle;
  /**
   * The frame the names are set in, on a card whose pack sets them in one. Stored only when it is not the lotus ring: absent, and on every
   * card saved before there was a choice, it is the lotus ring. Read it
   * through `namesFrameOf` in lib/namesFrame.ts.
   */
  namesFrame?: NamesFrame;
  /**
   * Whether a guest may keep a printable copy of the card ("Save as PDF").
   * Stored only as `false`, by a host who turned it off: absent, and on every
   * card saved before the switch, the copy is offered. Read it through
   * `pdfDownloadOn` in lib/pdfDownload.ts.
   */
  pdfDownload?: boolean;
  /**
   * The decorative frame around the card's edges.
   *
   * Sits on the config beside the other decor decisions rather than inside
   * `style`, because it is a piece of the card's furniture the same way the
   * motif scatter is — and like the scatter, it is drawn by the canvas rather
   * than inherited by the sections.
   */
  borderStyle: CardBorderStyle;
  /** Host overrides for typography, colour and card length. */
  style: CardStyle;
  /**
   * The Muslim ornament pack's choices: which ornaments are on, and which
   * greeting and dua head the card.
   *
   * Always present, and always read through `traditionId` — the card acts on it
   * only when the tradition is "muslim", and the editor resets it to its
   * defaults the moment the host picks a different one. A card that is not a
   * Muslim card therefore cannot render a Muslim ornament even if a stale
   * config were somehow to reach it.
   */
  ornamentConfig: OrnamentConfig;
  /**
   * Whether this invitation has been paid for.
   *
   * Lives on the config rather than beside it because it is the one thing that
   * changes how the finished card is presented: an unpaid card is watermarked
   * wherever it is shown. Nothing charges anyone yet — a stored event is paid
   * by definition today, and the editor's own draft is not.
   */
  isPaid: boolean;
  /**
   * The host's own wording of the WhatsApp message, per language, kept from
   * the share sheet on the dashboard. Absent until a host edits one, and a
   * language with no entry sends the message built from the card.
   *
   * Written only by saveShareMessage, never by the editor: the editor builds
   * its config from its own controls, so updateEvent carries this across from
   * the stored row. Stripped from the guest's read, since it is the host's.
   */
  shareMessages?: Partial<Record<CardLanguage, SavedShareMessage>>;
  /**
   * One small picture centred at the very top of the card's opening, above
   * the sacred line: a deity's image a family asked for, say. Set per card
   * by Lifafa, never by the editor, and carried across a host's save like
   * `shareMessages`. Only a path under /card-art/ is drawn (see
   * lib/cardTopImage.ts). Absent on every other card.
   */
  topImage?: CardTopImage;
  /**
   * What the host's dashboard calls this card, where that should differ from
   * the title on the card. Set per card by Lifafa, carried across a save like
   * `topImage`. Absent on every other card, which the dashboard titles as it
   * always has.
   */
  hostTitle?: string;
  /**
   * A stylesheet for this one card's guest page, for a change a family asked
   * for that no setting makes: say, the cover's words moved off the artwork.
   * Set per card by Lifafa, never by the editor, and carried across a save
   * like `topImage`. Printed by app/i/[inviteCode]/page.tsx with any "<"
   * taken out (see cardCustomCss in lib/cardTopImage.ts). Absent on every
   * other card.
   */
  customCss?: string;
  /**
   * True to leave the "Made with Lifafa" credit off the end of this one card
   * (its guest page, previews and print copy). Set per card by Lifafa, never
   * by the editor, and carried across a save like `customCss`. Absent on
   * every other card, which keeps the credit.
   */
  hideCredit?: boolean;
  /**
   * Which way the card opens: 2 for the softer music (lib/cardMusic.ts) and
   * the cover words fitted above the artwork (`headFloor` and "one-line" on
   * CoverArt). Written by createEvent on every card made from 29 Dec 2026 on,
   * never by the editor, and carried across a save as stored. Absent on every
   * card made before, bought or not, and those open exactly as they did.
   */
  opening?: 2;
  /**
   * The families ("one" the first side, "two" the second, as FamilyBlock.key)
   * whose parents the card's closing words leave out, for a family that asked
   * to be named only in Meet the Couple. Read by the template's closing itself,
   * so it holds on the guest page and in every preview alike. Set per card by
   * Lifafa, never by the editor, and carried across a save like `hideCredit`.
   */
  hideClosingParents?: readonly ("one" | "two")[];
  /**
   * Who the card is signed by at its very end, for a family that asked for it,
   * as they wrote it ("Sharma & Family"): Monisha Ivory's closing prints it
   * under "With love". Set per card by Lifafa, never by the editor, and
   * carried across a save like `hideCredit`. Absent on every other card,
   * which ends as it always has.
   */
  closingFrom?: string;
  /**
   * The name of the card's first function, where the event's title says
   * something else ("Wedding Invitation" over a Mehndi): Monisha Ivory only,
   * whose list of functions, calendar entry and WhatsApp text read it through
   * withFirstFunctionName (lib/firstFunction.ts). The page's title and the
   * link's preview keep the event's title. Set per card by Lifafa, never by
   * the editor, and carried across a save like `closingFrom`. Absent on
   * every other card, whose first function is named by the event's title.
   */
  firstFunctionName?: string;
  /**
   * One line the card opens with, under `topImage` where it has one: a
   * greeting a family asked for, as they wrote it ("॥ श्री गणेशाय नमः ॥").
   * Set per card by Lifafa, never by the editor, and carried across a save
   * like `topImage`. Read through cardTopGreeting in lib/cardTopImage.ts.
   * Absent on every other card.
   */
  topGreeting?: CardTopGreeting;
  /**
   * The couple's own photographs, for a template with a place for them
   * (Monisha Ivory's "Our Story"). Set per card by Lifafa, never by the
   * editor, and carried across a save like `topImage`. Read through
   * cardStoryPhotos in lib/cardStoryPhotos.ts, which draws only files this
   * site or its own storage serves. Absent on every other card.
   */
  storyPhotos?: readonly CardStoryPhoto[];
  /**
   * The couple's own photographs on the two cards of "Meet the Couple", in
   * place of the drawn figures: each cut out of its background, from the
   * waist up. Set per card by Lifafa when a host asks, never by the editor,
   * and carried across a save like `topImage`. Read through couplePhotosOf in
   * lib/coupleCard.ts, which draws only files this site or its own storage
   * serves. Absent on every other card, and a person with none keeps the
   * figure.
   */
  couplePhotos?: CardCouplePhotos;
}

export interface CardCouplePhotos {
  groom?: CardCouplePhoto;
  bride?: CardCouplePhoto;
}

export interface CardCouplePhoto {
  /** A path under /card-art/, or a public address in this project's Supabase Storage. A transparent WebP or PNG. */
  src: string;
  /** Read out in its place. */
  alt: string;
}

export interface CardStoryPhoto {
  /** A path under /card-art/, or a public address in this project's Supabase Storage. */
  src: string;
  /** Read out in its place. */
  alt: string;
  /** Which part of it the frame keeps, as CSS object-position: "50% 25%". The upper middle when absent. */
  position?: string;
  /**
   * Which of the template's own pictures it is drawn in place of, on a
   * template that has these places (Lakeside Blush): the first screen's, the
   * venue's, or the one at the end. Absent, it is a picture among the card's
   * own, drawn where the template keeps those.
   */
  place?: CardPhotoPlace;
}

export type CardPhotoPlace = "first" | "venue" | "closing";

export interface CardTopGreeting {
  /** The line exactly as the family gave it. */
  text: string;
  /** Its language, for the font and for a screen reader: "hi" for Devanagari. */
  lang?: string;
}

export interface CardTopImage {
  /** A same-site path under /card-art/, e.g. "/card-art/kumra-jagran/maa-durga.webp". */
  src: string;
  /** Read out in its place. */
  alt: string;
  /** Drawn width in card px; 110 when absent. */
  width?: number;
}

/** A WhatsApp message the host rewrote. See CardConfig.shareMessages. */
export interface SavedShareMessage {
  text: string;
  /**
   * The message the card built when the host edited it. When the card
   * builds a different one now (the date or venue moved), the share sheet
   * says the host's version may be out of date.
   */
  basedOn: string;
}
