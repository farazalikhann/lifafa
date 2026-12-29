import type { DesignState } from "@/lib/designDefaults";
import { DEFAULT_NAMES_FRAME } from "@/lib/namesFrame";
import { DEFAULT_ORNAMENT_CONFIG } from "@/lib/ornaments/muslim";
import { fitContrast } from "@/lib/contrast";
import { getPalette } from "@/lib/palettes";
import {
  PRIMARY_MIN_RATIO,
  SECONDARY_MIN_RATIO,
  getTextPair,
  paletteTextColors,
  type TextPairId,
} from "@/lib/textColors";
import { getTraditionPack } from "@/lib/traditionPacks";
import type {
  NamesFrame,
  ButterflyStyle,
  CardBorderStyle,
  DecorIntensity,
  DecorMotion,
  FlyingKind,
  NatureKind,
  PetalFlower,
  PetalStyle,
  RoyalTexturePattern,
} from "@/types/card";
import type { CoverAnimationId } from "@/types/coverAnimation";
import type { TraditionId } from "@/types/occasion";
import type { AnyOrnamentId, OrnamentConfig } from "@/types/ornament";
import type { CardDensity, FontPairId, PaletteId } from "@/types/style";

/**
 * Ready-made looks a host can put on their card in one click.
 *
 * A PRESET IS A LOOK AND NOTHING ELSE. It writes to the card's design values,
 * and to none of the rest: never the
 * names, the date, the venue, the note, the sections or the replies. The
 * greeting and the dua are never changed either — those are words a family
 * chose to put on their card, and a palette click must not choose them again;
 * a card with none gets the preset's, and only then.
 * Calligraphy is set outright by every look: each is built around its
 * word-mark, so it sets the one it names, or none, whatever the card had (see
 * `calligraphy`). `calligraphyIfNone` is still understood, for a look that
 * only wants to fill an empty head.
 * The card is saved exactly as it always was; a preset is only a quicker way
 * of setting values a host could have set by hand.
 *
 * Every value below is one the editor already offers. The types hold the
 * palettes, fonts, borders and motions to that; the ornaments are held to it by
 * `applyPreset`, which resolves each through the tradition's own pack and drops
 * anything the pack does not offer as a shape.
 */

/** Everything a preset may set. Each preset sets a subset of it. */
interface PresetSettings {
  paletteId: PaletteId;
  /** A hex accent laid over the palette's own, or null for the palette's. */
  accentOverride: string | null;
  fontPairId: FontPairId;
  density: CardDensity;
  borderStyle: CardBorderStyle;
  decorMotion: DecorMotion;
  decorIntensity: DecorIntensity;
  butterflies: ButterflyStyle;
  leaves: boolean;
  /**
   * The kind that flies and the kind that drifts, on a preset that wants
   * another than the first of each. A preset that turns either on without
   * naming one gets butterflies, or the green leaf: what every look had
   * before there was a choice. One that leaves it off leaves the host's kind
   * as it was, for when they turn it back on themselves.
   */
  flying?: FlyingKind;
  nature?: NatureKind;
  petals: PetalStyle;
  /**
   * The flower, on a preset that turns petals on. Left out of one that does
   * not, so applying it keeps whichever flower the host had picked for when
   * they turn petals back on themselves.
   */
  petalFlower?: PetalFlower;
  /**
   * The text pair whose two inks the look is set in, on the look's own
   * palette: the pair's card colour is not taken, only its Primary and
   * Secondary. A preset that names none gets the pair nearest its palette.
   */
  textPairId?: TextPairId;
  /**
   * The royal scroll, on a look that has its date unroll. A look that names
   * no reveal has none of its own: it takes the scroll off a card that had
   * one from another look, and leaves a scratch panel or a plain date as the
   * host had it.
   */
  dateReveal?: "scroll";
  /**
   * The royal texture, on a look that is woven with it. Only ever turned on:
   * a look that does not name it leaves the card's ground as the host had it.
   */
  royalTexture?: true;
  /**
   * Which cloth that texture is, on a look woven with one that is not the
   * damask: the paisley or the jaal. Read only with `royalTexture`.
   */
  royalTexturePattern?: Exclude<RoyalTexturePattern, "damask">;
  /**
   * The frame the names are set in, on a look for a card that sets its
   * names in one. A look for such a card that names none gets the lotus ring,
   * which is what the card has before anyone chooses; a look for any other
   * card leaves the host's frame as it was, for it is not drawn there.
   */
  namesFrame?: NamesFrame;
  coverAnimation: CoverAnimationId;
  /**
   * The pack's shapes to switch on: what hangs, what sits in the corners, the
   * divider. Calligraphy ids are ignored here even if listed; they have the
   * field below.
   */
  ornaments: readonly AnyOrnamentId[];
  /**
   * The calligraphy that heads the card when the host has chosen none.
   *
   * Only ever added, and only to a card with no calligraphy at all: a host who
   * picked any panel of their own keeps their choice, untouched and unjoined.
   */
  calligraphyIfNone: readonly AnyOrnamentId[];
  /**
   * The calligraphy the card heads with, set outright: this one panel, or none
   * for null, replacing whatever the card had. For a look whose whole design
   * is its word-mark — the Vivah presets — where keeping the host's old panel
   * would leave a different card behind the preset's name. Wins over
   * `calligraphyIfNone` when both are given.
   */
  calligraphy: AnyOrnamentId | null;
  /**
   * The opening greeting and blessing (the shlok, on a Hindu card) a card gets
   * when it has none: a pack row id each. Only ever added — a family's own
   * choice, "none" included, is words on their card and a preset never
   * replaces it — and never taken away when another preset is chosen.
   */
  greetingIfNone: string;
  blessingIfNone: string;
}

export interface Preset {
  id: string;
  name: string;
  /** One short line, shown under the name. */
  description: string;
  /**
   * Whose tradition this look belongs to, which is also the tradition it
   * switches the card to. The picker groups presets by it.
   */
  tradition: Exclude<TraditionId, "none">;
  settings: Partial<PresetSettings>;
}

/**
 * The gold of the Midnight palette's accent, lent to a palette whose own accent
 * is not gold. Taken from lib/palettes.ts rather than invented, and it clears
 * 9:1 on Forest's background and surface both.
 */
const PALETTE_GOLD = "#D8B26A";

/**
 * The Blush palette's terracotta, which is also the Haldi Saffron pair's own
 * accent: the nearest thing the card has to kesri, lent to Sand. From
 * lib/palettes.ts and lib/textColors.ts rather than invented, and 5.1:1 on
 * Sand's background.
 */
const PALETTE_KESRI = "#974B2E";

/** The Champagne Classic pair's own gold, the one gold the card has that reads on a pale ground. */
const PALETTE_CHAMPAGNE = "#86672E";

/**
 * The presets, in the order the picker lays them out.
 *
 * Four Nikah looks, each pulling a different way (soft, regal, night-time,
 * plain) so that no two read as the same card in a different colour. They are
 * built the way the Vivah ones are, described below: each sets everything it
 * is about, its one word-mark, what hangs, what stands above the names and in
 * the corners, so moving from one to the next leaves nothing of the first
 * behind. The greeting and the dua they open with are added only to a card
 * that has none, and a look headed by the Barakallahu lakuma word-mark never
 * adds the dua that says the same words. Then
 * four Vivah looks: Shubh Vivah, ivory in crimson roses under a marigold
 * garland; Shri Ganesh, ivory with the blossom frame; Toran Blush; and Maroon
 * Royal, the maroon card woven with the paisley under a toran.
 *
 * EIGHT OF THESE ARE TRADITIONS TEMPLATES (templates/*, through
 * presetTemplate), and those eight, with Ivory Chapel and Classic, are each a
 * look no other card in the collection shares: no two share a painting and a
 * palette, or a frame and its flowers. The two Hindu ones, Shubh Vivah Ivory
 * and Maroon Royal, open with Shri Ganesh, as most Hindu wedding cards do: the
 * Shubh Vivah word-mark, which draws him above the words. No other figure or
 * face is drawn on any of them, and Ganesh on none but those two. Which
 * painting each has, the colour it is printed in and the garland between its
 * sections are the template's (its config.ts), not the preset's.
 *
 * EVERY VIVAH PRESET SETS EVERYTHING IT IS ABOUT: the palette and accent, the
 * type, the length, the border, the motifs' motion and amount, the
 * butterflies, the leaves, the petals and their flower, the cover, the one
 * calligraphy and the whole of the top border, the place above the names and
 * the corners. So moving from one to the next leaves nothing of the first
 * behind; a slot a look leaves empty is emptied. Ganesh is only ever above the
 * names, and never on a card whose word-mark already draws him (Shubh Vivah).
 * The greeting and the shlok the designs open with are only ever added to a
 * card that has none — see `greetingIfNone`.
 *
 * THEN FOUR ANAND KARAJ LOOKS, built the way the Vivah ones are: each sets
 * everything it is about, its one word-mark included. Each is led by a
 * different piece of the Sikh pack — the khanda, the phulkari band, the
 * gurdwara arch, the Nishan Sahib — on a different ground, so the four are
 * four cards. Only the pack's own emblems, architecture and plants: no figure,
 * and nothing from another tradition. The words they open with are the pack's
 * own rows in lib/gurmukhiContent.ts, added only to a card that has none.
 *
 * THEN FOUR JAIN VIVAH LOOKS, built the same way, each on a different ground
 * and headed by a different word-mark. The swastika, the ahimsa hand and the
 * Siddhashila are emblems of the faith and are only ever above the names, one
 * to a look, which is the only place the pack draws them. The toran, the
 * kalash and the lotus are the rest: no figure, no face, and nothing from
 * another tradition. The words are the pack's own rows in lib/jainContent.ts,
 * added only to a card that has none. Where a look's word-mark is Jai
 * Jinendra, the greeting it adds is the Navkar's opening line instead: the
 * card does not draw a greeting its calligraphy already says (see
 * greetingSaidByCalligraphy in lib/calligraphy.ts).
 *
 * THEN THREE BUDDHIST VIVAH LOOKS, built the same way: sand and jade, saffron
 * and midnight, each headed by a different word-mark and hung with the prayer
 * flags. The dharma wheel, the endless knot and the stupa are emblems of the
 * faith and are only ever above the names, one to a look. The lotus, the
 * Bodhi leaf and the conch are the corners. No figure and no face: the Buddha
 * is never drawn. The words are the pack's own rows in lib/buddhistContent.ts,
 * added only to a card that has none.
 */
const PRESETS: readonly Preset[] = [
  {
    id: "nikah-blush",
    name: "Nikah Blush",
    description: "Blush roses, a rose-lit garden, strung lights and cherry blossom.",
    tradition: "muslim",
    settings: {
      paletteId: "blush",
      textPairId: "ivoryRose",
      /* Cream's rose, not Blush's terracotta: the look is rose throughout. */
      accentOverride: "#A4394F",
      fontPairId: "romantic",
      density: "comfortable",
      /* Pink, red and white roses down both sides. */
      borderStyle: "flowerBlush",
      decorMotion: "float",
      decorIntensity: "subtle",
      butterflies: "purple",
      leaves: false,
      petals: "open",
      petalFlower: "cherryBlossom",
      /* The cream envelope, the couple's initials on its wax seal; the roses are on the card inside. */
      coverAnimation: "envelope-seal",
      /* Strung lights at the head, as at a nikah; the lanterns are Midnight Lantern's. */
      ornaments: ["hangingLights"],
      calligraphy: "bismillah",
      greetingIfNone: "salam",
      blessingIfNone: "jamaBaynakuma",
    },
  },
  {
    id: "emerald-royal",
    name: "Emerald Royal",
    description: "Deep green and gold on the royal texture, lights and a gold star.",
    tradition: "muslim",
    settings: {
      paletteId: "forest",
      textPairId: "midnightGold",
      accentOverride: PALETTE_GOLD,
      fontPairId: "classic",
      density: "airy",
      borderStyle: "flowerGold",
      decorMotion: "drift",
      decorIntensity: "subtle",
      butterflies: "none",
      leaves: false,
      petals: "none",
      royalTexture: true,
      coverAnimation: "envelope-seal",
      ornaments: ["hangingLights", "geometricStar"],
      calligraphy: "bismillah",
      greetingIfNone: "salamFull",
      blessingIfNone: "jamaBaynakuma",
    },
  },
  {
    id: "midnight-lantern",
    name: "Midnight Lantern",
    description: "Night blue, blue roses and gold, lanterns over the moonlit lake, fireflies.",
    tradition: "muslim",
    settings: {
      paletteId: "midnight",
      textPairId: "midnightGold",
      dateReveal: "scroll",
      /* Midnight's own accent is already the gold this look is named for. */
      accentOverride: null,
      fontPairId: "luxe",
      density: "comfortable",
      /* Blue roses on gold scrollwork, the night's own colour. */
      borderStyle: "flowerBlue",
      decorMotion: "float",
      decorIntensity: "subtle",
      /* On, so something flies; what flies is fireflies, not butterflies. */
      butterflies: "yellow",
      flying: "fireflies",
      leaves: false,
      petals: "none",
      /* The breeze, drawn on the card's own navy. */
      coverAnimation: "petal-dust",
      ornaments: ["lantern", "crescentMoon", "stars"],
      /* The marriage verse, so this look does not open the way the other three do. */
      calligraphy: "versePairs",
      greetingIfNone: "salam",
      blessingIfNone: "barakallah",
    },
  },
  {
    id: "ivory-grace",
    name: "Ivory Grace",
    description: "Warm ivory and gold, a slim frame and a fine arabesque.",
    tradition: "muslim",
    settings: {
      paletteId: "cream",
      textPairId: "champagneClassic",
      /* Cream's own accent is rose; this look is ivory and gold. */
      accentOverride: PALETTE_CHAMPAGNE,
      fontPairId: "elegant",
      density: "airy",
      borderStyle: "flowerIvory",
      decorMotion: "none",
      decorIntensity: "subtle",
      butterflies: "none",
      leaves: false,
      /* A few white petals as the card opens, and then nothing moving. */
      petals: "open",
      petalFlower: "mogra",
      coverAnimation: "fold-unfold",
      ornaments: ["arabesqueBorder"],
      calligraphy: "barakallah",
      greetingIfNone: "salam",
      /* Not Barakallahu lakuma: the word-mark already says it. */
      blessingIfNone: "jamaBaynakuma",
    },
  },
  {
    id: "shubh-vivah-ivory",
    name: "Shubh Vivah",
    description: "Ivory and crimson roses, the lake palace, a marigold garland and varmala.",
    tradition: "hindu",
    settings: {
      paletteId: "cream",
      textPairId: "ivoryRose",
      dateReveal: "scroll",
      accentOverride: null,
      fontPairId: "royal",
      density: "comfortable",
      /* Crimson roses on gold scrollwork: kumkum and gold on ivory. */
      borderStyle: "flowerCrimson",
      decorMotion: "float",
      decorIntensity: "subtle",
      butterflies: "none",
      leaves: false,
      petals: "both",
      petalFlower: "marigold",
      coverAnimation: "fold-unfold",
      /* Om rather than Ganesh above the names: Shubh Vivah already draws Ganesh. */
      ornaments: ["marigold", "om", "kalash"],
      /* The marigold and mogra garland, under the marigold garland and among marigold petals. */
      namesFrame: "varmala",
      /* Shubh Vivah with Shri Ganesh above it: the opening a Hindu wedding card is expected to have. */
      calligraphy: "shubhVivah",
      greetingIfNone: "ganeshaya",
      blessingIfNone: "vakratunda",
    },
  },
  {
    id: "shri-ganesh-blossom",
    name: "Shri Ganesh",
    description: "Ivory with a blossom frame, a marigold garland, Om and kalash.",
    tradition: "hindu",
    settings: {
      paletteId: "cream",
      textPairId: "haldiSaffron",
      dateReveal: "scroll",
      accentOverride: null,
      fontPairId: "royal",
      density: "comfortable",
      borderStyle: "flowerBackground",
      decorMotion: "float",
      decorIntensity: "subtle",
      butterflies: "red",
      leaves: false,
      petals: "both",
      petalFlower: "lotus",
      coverAnimation: "fold-unfold",
      /* Kalash alone in the corners stands in both, the right one mirrored. */
      ornaments: ["marigold", "om", "kalash"],
      /* A garland of marigold and mogra, under the marigold garland and in haldi and saffron. */
      namesFrame: "varmala",
      calligraphy: "shriGaneshaya",
      greetingIfNone: "ganeshaya",
      blessingIfNone: "vakratunda",
    },
  },
  {
    id: "toran-blush",
    name: "Toran Blush",
    description: "Soft blush with a blossom frame, a toran, Om and diyas.",
    tradition: "hindu",
    settings: {
      paletteId: "blush",
      textPairId: "ivoryRose",
      accentOverride: null,
      fontPairId: "royal",
      density: "comfortable",
      borderStyle: "flowerBackground",
      decorMotion: "float",
      decorIntensity: "subtle",
      butterflies: "red",
      leaves: false,
      petals: "both",
      petalFlower: "lotus",
      coverAnimation: "fold-unfold",
      ornaments: ["toran", "om", "diya"],
      /* Fine gold scrollwork, light enough for blush, and wide under the toran. */
      namesFrame: "paisley",
      calligraphy: "shriGaneshaya",
      greetingIfNone: "ganeshaya",
      blessingIfNone: "vakratunda",
    },
  },
  {
    id: "maroon-royal",
    name: "Maroon Royal",
    description: "Maroon paisley brocade, a toran, ivory roses and the carved jharokha.",
    tradition: "hindu",
    settings: {
      paletteId: "maroon",
      textPairId: "royalMaroon",
      accentOverride: null,
      fontPairId: "regal",
      density: "comfortable",
      /* Ivory and pink roses on a gold rule: a photo frame that holds on a dark ground. */
      borderStyle: "flowerIvory",
      decorMotion: "drift",
      decorIntensity: "subtle",
      butterflies: "none",
      /* Gold leaves drifting over the brocade. */
      leaves: true,
      nature: "goldLeaves",
      /* White, not red: rose petals disappear into maroon. */
      petals: "open",
      petalFlower: "mogra",
      /* Woven: the paisley brocade is the ground, and there is no painting over it. */
      royalTexture: true,
      royalTexturePattern: "paisley",
      /* Maroon velvet with gold fringe, the colour of the card behind it. */
      coverAnimation: "curtain-reveal",
      /* The white lotus mandala turning in the two top corners, over the brocade. */
      ornaments: ["toran", "swastik", "diya", "mandala"],
      /* A carved gold arch on maroon: the palace doorway the look is named for. */
      namesFrame: "jharokha",
      /* Shubh Vivah with Shri Ganesh above it: the opening a Hindu wedding card is expected to have. */
      calligraphy: "shubhVivah",
      greetingIfNone: "ganeshaya",
      blessingIfNone: "vakratunda",
    },
  },
  {
    id: "kesri-anand-karaj",
    name: "Kesri Anand Karaj",
    description: "Saffron on sand, the phulkari band over a jaal weave, the Khanda and marigolds.",
    tradition: "sikh",
    settings: {
      paletteId: "sand",
      textPairId: "haldiSaffron",
      /* Sand's own accent is brown; the word-mark and the rules want kesri. */
      accentOverride: PALETTE_KESRI,
      fontPairId: "warm",
      density: "comfortable",
      /* Yellow blossoms, the nearest of the flower frames to kesri. */
      borderStyle: "flowerGold",
      decorMotion: "float",
      decorIntensity: "subtle",
      butterflies: "yellow",
      leaves: false,
      petals: "open",
      petalFlower: "marigold",
      /* No painting: the jaal, a trellis of flowers, is the ground. */
      royalTexture: true,
      royalTexturePattern: "jaal",
      coverAnimation: "fold-unfold",
      /* The phulkari band at the head, the Khanda above the names, gold lotuses in the corners. */
      ornaments: ["kandaFloralBorder", "khanda", "lotus"],
      calligraphy: "anandKaraj",
      greetingIfNone: "ikOnkar",
      blessingIfNone: "anandBlessing",
    },
  },
  {
    id: "phulkari-blush",
    name: "Phulkari Blush",
    description: "Festive blush with the phulkari border, lotuses and butterflies.",
    tradition: "sikh",
    settings: {
      paletteId: "blush",
      textPairId: "ivoryRose",
      accentOverride: null,
      fontPairId: "romantic",
      density: "comfortable",
      /* No frame: the phulkari band is the border, and a second one would crowd it. */
      borderStyle: "none",
      decorMotion: "float",
      decorIntensity: "normal",
      butterflies: "yellow",
      leaves: false,
      petals: "both",
      petalFlower: "lotus",
      coverAnimation: "petal-dust",
      ornaments: ["kandaFloralBorder", "lotus"],
      calligraphy: "shubhViah",
      greetingIfNone: "ikOnkar",
      blessingIfNone: "anandBlessing",
    },
  },
  {
    id: "gurdwara-ivory",
    name: "Gurdwara Ivory",
    description: "Ivory and gold, the valley at first light, the names under a gurdwara arch.",
    tradition: "sikh",
    settings: {
      paletteId: "cream",
      textPairId: "champagneClassic",
      /* Cream's own accent is rose; this look is ivory and gold. */
      accentOverride: PALETTE_CHAMPAGNE,
      fontPairId: "elegant",
      density: "airy",
      /* A slim gold double rule with small roses at its corners. */
      borderStyle: "flowerRosegold",
      decorMotion: "drift",
      decorIntensity: "subtle",
      butterflies: "none",
      /* Golden ivory feathers drifting, slow and calm. */
      leaves: true,
      nature: "feathers",
      /* Rose petals as the card opens, as at an Anand Karaj. */
      petals: "open",
      petalFlower: "rose",
      coverAnimation: "envelope-seal",
      /* Ik Onkar above, the names under the arch, the Nishan Sahib at the sides. */
      ornaments: ["ikOnkar", "gurudwaraArch", "nishanSahibPennant"],
      calligraphy: "satnamWaheguru",
      greetingIfNone: "ikOnkar",
      blessingIfNone: "anandBlessing",
    },
  },
  {
    id: "royal-midnight",
    name: "Royal Midnight",
    description: "Night blue and gold, the Nishan Sahib and the Khanda.",
    tradition: "sikh",
    settings: {
      paletteId: "midnight",
      textPairId: "midnightGold",
      dateReveal: "scroll",
      /* Midnight's own accent is already gold. */
      accentOverride: null,
      fontPairId: "regal",
      density: "comfortable",
      borderStyle: "flowerNoir",
      decorMotion: "float",
      decorIntensity: "subtle",
      butterflies: "none",
      leaves: false,
      petals: "none",
      coverAnimation: "curtain-reveal",
      ornaments: ["khanda", "nishanSahibPennant"],
      calligraphy: "waheguru",
      greetingIfNone: "ikOnkar",
      blessingIfNone: "anandBlessing",
    },
  },
  {
    id: "jinendra-ivory",
    name: "Jinendra Ivory",
    description: "Ivory, maroon and gold, a toran, the swastika and lotus petals.",
    tradition: "jain",
    settings: {
      paletteId: "cream",
      /* Maroon for the second ink, and gold for the word-mark and the rules. */
      textPairId: "ivoryRose",
      accentOverride: PALETTE_CHAMPAGNE,
      fontPairId: "royal",
      density: "comfortable",
      /* No frame: the toran is the border, and a second one would crowd it. */
      borderStyle: "none",
      decorMotion: "float",
      decorIntensity: "subtle",
      butterflies: "none",
      leaves: false,
      petals: "open",
      petalFlower: "lotus",
      coverAnimation: "fold-unfold",
      ornaments: ["tornGate", "swastika"],
      calligraphy: "jainJaiJinendra",
      /* Not Jai Jinendra: the word-mark already says it. */
      greetingIfNone: "navkarOpening",
      blessingIfNone: "mangalBlessing",
    },
  },
  {
    id: "mahavir-saffron",
    name: "Mahavir Saffron",
    description: "Warm sand and saffron, a toran, the Siddhashila and kalash.",
    tradition: "jain",
    settings: {
      paletteId: "sand",
      textPairId: "haldiSaffron",
      /* Sand's own accent is brown; the word-mark and the rules want saffron. */
      accentOverride: PALETTE_KESRI,
      fontPairId: "royal",
      density: "comfortable",
      borderStyle: "none",
      decorMotion: "float",
      decorIntensity: "subtle",
      butterflies: "none",
      leaves: false,
      petals: "open",
      petalFlower: "marigold",
      coverAnimation: "envelope-seal",
      /* Kalash alone in the corners stands in both, the right one mirrored. */
      ornaments: ["tornGate", "siddhaShila", "kalash"],
      calligraphy: "jainShriMahaviraya",
      greetingIfNone: "jaiJinendra",
      blessingIfNone: "mangalBlessing",
    },
  },
  {
    id: "lotus-blush",
    name: "Lotus Blush",
    description: "Blush in a scalloped frame, the toran, lotuses, the ahimsa hand and a jaal weave.",
    tradition: "jain",
    settings: {
      paletteId: "blush",
      textPairId: "ivoryRose",
      accentOverride: null,
      fontPairId: "classic",
      density: "comfortable",
      /* A scalloped line in the card's terracotta: lotuses lead, not roses. */
      borderStyle: "scallopedFrame",
      decorMotion: "float",
      decorIntensity: "subtle",
      /* On, so something flies; what flies is dragonflies, as over a lotus pond. */
      butterflies: "yellow",
      flying: "dragonflies",
      leaves: false,
      petals: "both",
      petalFlower: "lotus",
      /* No painting: the jaal is the ground. */
      royalTexture: true,
      royalTexturePattern: "jaal",
      /* The floral gatefold with its satin bow, in blush and white roses. */
      coverAnimation: "ribbon-seal",
      /* The toran at the head, the hand above the names, kalash and lotus in the corners. */
      ornaments: ["tornGate", "ahimsaHand", "kalash", "lotus"],
      calligraphy: "jainMangalParinay",
      greetingIfNone: "jaiJinendra",
      blessingIfNone: "mangalBlessing",
    },
  },
  {
    id: "royal-midnight-jain",
    name: "Royal Midnight Jain",
    description: "Night blue and gold, a toran, the swastika and kalash.",
    tradition: "jain",
    settings: {
      paletteId: "midnight",
      textPairId: "midnightGold",
      /* Midnight's own accent is already gold. */
      accentOverride: null,
      fontPairId: "regal",
      density: "comfortable",
      borderStyle: "none",
      decorMotion: "float",
      decorIntensity: "subtle",
      butterflies: "none",
      leaves: false,
      petals: "none",
      coverAnimation: "curtain-reveal",
      ornaments: ["tornGate", "swastika", "kalash"],
      calligraphy: "jainMangalParinay",
      greetingIfNone: "jaiJinendra",
      blessingIfNone: "mangalBlessing",
    },
  },
  {
    id: "bodhi-ivory",
    name: "Bodhi Ivory",
    description: "Sand and jade, prayer flags over the valley tree, the endless knot and a Bodhi leaf.",
    tradition: "buddhist",
    settings: {
      paletteId: "sand",
      /* Deep green for the first ink, and the sage pair's bronze for the second. */
      textPairId: "sageGarden",
      /* Jade for the word-mark and the rules: 4.6:1 on Sand. */
      accentOverride: "#4A6B52",
      fontPairId: "clean",
      density: "comfortable",
      /* No frame: the flags are the border, and a second one would crowd them. */
      borderStyle: "none",
      decorMotion: "drift",
      decorIntensity: "subtle",
      butterflies: "none",
      /* Green leaves drifting from the tree. */
      leaves: true,
      nature: "greenLeaves",
      petals: "none",
      /* The breeze, drawn on the card's own sand. */
      coverAnimation: "petal-dust",
      /* The Bodhi leaf at the left and the conch at the right: the pack's own order. */
      ornaments: ["prayerFlagString", "endlessKnot", "bodhiLeaf", "conchShell"],
      calligraphy: "buddhistBuddhamSaranam",
      greetingIfNone: "namoBuddhaya",
      /* The Mangala Sutta's verse on the home: the pack's wedding blessing. */
      blessingIfNone: "unionBlessing",
    },
  },
  {
    id: "lotus-saffron",
    name: "Lotus Saffron",
    description: "Warm sand and saffron, prayer flags, the endless knot and lotuses.",
    tradition: "buddhist",
    settings: {
      paletteId: "sand",
      textPairId: "haldiSaffron",
      /* Sand's own accent is brown; the word-mark and the rules want saffron. */
      accentOverride: PALETTE_KESRI,
      fontPairId: "royal",
      density: "comfortable",
      borderStyle: "none",
      decorMotion: "float",
      decorIntensity: "subtle",
      butterflies: "none",
      leaves: false,
      /* A few lotus petals as the card opens, and then none. */
      petals: "open",
      petalFlower: "lotus",
      coverAnimation: "petal-dust",
      /* The lotus alone in the corners stands in both, the right one mirrored. */
      ornaments: ["prayerFlagString", "endlessKnot", "lotus"],
      calligraphy: "buddhistMangalParinay",
      greetingIfNone: "namoBuddhaya",
      blessingIfNone: "unionBlessing",
    },
  },
  {
    id: "royal-midnight-bodhi",
    name: "Royal Midnight Bodhi",
    description: "Night blue and gold on the royal texture, prayer flags, a stupa and the conch.",
    tradition: "buddhist",
    settings: {
      paletteId: "midnight",
      textPairId: "midnightGold",
      /* Midnight's own accent is already gold. */
      accentOverride: null,
      fontPairId: "regal",
      density: "comfortable",
      borderStyle: "none",
      decorMotion: "float",
      decorIntensity: "subtle",
      butterflies: "none",
      leaves: false,
      petals: "none",
      royalTexture: true,
      coverAnimation: "curtain-reveal",
      /* The conch alone in the corners stands in both, the same way round: it is never mirrored. */
      ornaments: ["prayerFlagString", "stupaOutline", "conchShell"],
      calligraphy: "buddhistShubhVivah",
      greetingIfNone: "namoBuddhaya",
      blessingIfNone: "unionBlessing",
    },
  },
];

/**
 * How the picker heads each tradition's presets.
 *
 * A tradition gets a group once it has presets and a label here; a new one is a
 * row in each table and nothing in the picker.
 */
const GROUP_LABELS: Partial<Record<TraditionId, string>> = {
  muslim: "Nikah",
  hindu: "Vivah",
  sikh: "Anand Karaj",
  jain: "Jain Vivah",
  buddhist: "Buddhist Vivah",
};

export interface PresetGroup {
  tradition: Exclude<TraditionId, "none">;
  label: string;
  presets: readonly Preset[];
}

/** The presets by tradition, in the order each tradition first appears above. */
export const PRESET_GROUPS: readonly PresetGroup[] = PRESETS.reduce<
  PresetGroup[]
>((groups, preset) => {
  const group = groups.find((entry) => entry.tradition === preset.tradition);

  if (group !== undefined) {
    group.presets = [...group.presets, preset];
    return groups;
  }

  return [
    ...groups,
    {
      tradition: preset.tradition,
      label: GROUP_LABELS[preset.tradition] ?? preset.tradition,
      presets: [preset],
    },
  ];
}, []);

/**
 * The design with this preset laid over it.
 *
 * Only what the preset names changes. The ornament pack follows the rule the
 * tradition pills keep: arriving from another tradition starts the pack empty,
 * so nothing from the old pack — its greeting, its shlok, its kalash — can
 * cross into the new one. Staying within the tradition keeps the greeting, the
 * dua and any calligraphy the host picked, and swaps only the shapes.
 *
 * Calligraphy is then set outright if the preset names one (`calligraphy`),
 * and otherwise left alone if there is any and given the preset's
 * `calligraphyIfNone` if there is none. Never more than one piece either way.
 * The greeting and the dua or shlok are never changed or removed; a card with
 * none of either gets the preset's own, if it names one.
 *
 * Everything comes out in the pack's own order, and only what the pack offers
 * in that role: an id it does not know, a calligraphy panel listed as a shape,
 * or a shape listed as calligraphy is dropped rather than trusted.
 */
export function applyPreset(design: DesignState, preset: Preset): DesignState {
  const { settings } = preset;
  const pack = getTraditionPack(preset.tradition);
  const sameTradition = design.traditionId === preset.tradition;
  const kept: OrnamentConfig = sameTradition
    ? design.ornamentConfig
    : DEFAULT_ORNAMENT_CONFIG;

  let ornamentConfig = kept;

  if (pack !== null) {
    const isCalligraphy = (id: AnyOrnamentId): boolean =>
      pack.calligraphyIds.includes(id);
    /*
      One piece at most: the preset's own if it sets one, else the card's
      latest, else the preset's first.
    */
    const keptCalligraphy = kept.enabledOrnaments.filter(isCalligraphy);
    const calligraphy =
      settings.calligraphy !== undefined
        ? settings.calligraphy === null
          ? []
          : [settings.calligraphy]
        : keptCalligraphy.length > 0
          ? keptCalligraphy.slice(-1)
          : (settings.calligraphyIfNone ?? []).slice(0, 1);
    const shapes =
      settings.ornaments ??
      kept.enabledOrnaments.filter((id) => !isCalligraphy(id));

    const enabledOrnaments = pack.ornaments
      .map((entry) => entry.id)
      .filter((id) =>
        isCalligraphy(id) ? calligraphy.includes(id) : shapes.includes(id),
      );

    /* Words only where the card has none, and only ones the pack has. */
    const fill = (current: string | null, wanted: string | undefined): string | null =>
      current === null && wanted !== undefined && pack.findGreeting(wanted) !== null
        ? wanted
        : current;
    const fillBlessing = (current: string | null, wanted: string | undefined): string | null =>
      current === null && wanted !== undefined && pack.findBlessing(wanted) !== null
        ? wanted
        : current;

    ornamentConfig = {
      ...kept,
      enabledOrnaments,
      greetingId: fill(kept.greetingId, settings.greetingIfNone),
      blessingId: fillBlessing(kept.blessingId, settings.blessingIfNone),
    };
  }

  /*
    The look's two inks, on the palette it ends up with. A preset's inks are
    the look's, not a choice the host made, so a palette picked afterwards
    brings its own.
  */
  const paletteId = settings.paletteId ?? design.style.paletteId;
  const card = getPalette(paletteId).background;
  const textColors =
    settings.textPairId === undefined
      ? paletteTextColors(paletteId)
      : {
          textPrimary: fitContrast(
            getTextPair(settings.textPairId).primary,
            card,
            PRIMARY_MIN_RATIO,
          ),
          textSecondary: fitContrast(
            getTextPair(settings.textPairId).secondary,
            card,
            SECONDARY_MIN_RATIO,
          ),
          cardColor: null,
          accent: null,
          chosen: false,
        };

  /*
    The names' frame: the look's own, or the lotus ring for a look that names
    none on a card that sets its names in a frame, or the host's where the
    look is for a card that draws no such frame.
  */
  const namesFrame: NamesFrame =
    settings.namesFrame ??
    (pack?.framedNames === true ? DEFAULT_NAMES_FRAME : (design.namesFrame ?? DEFAULT_NAMES_FRAME));

  return {
    style: {
      fontPairId: settings.fontPairId ?? design.style.fontPairId,
      paletteId,
      density: settings.density ?? design.style.density,
      accentOverride:
        settings.accentOverride !== undefined
          ? settings.accentOverride
          : design.style.accentOverride,
      textColors,
    },
    borderStyle: settings.borderStyle ?? design.borderStyle,
    decorMotion: settings.decorMotion ?? design.decorMotion,
    decorIntensity: settings.decorIntensity ?? design.decorIntensity,
    butterflies: settings.butterflies ?? design.butterflies,
    leaves: settings.leaves ?? design.leaves,
    flying:
      settings.butterflies !== undefined && settings.butterflies !== "none"
        ? (settings.flying ?? "butterflies")
        : design.flying,
    nature: settings.leaves === true ? (settings.nature ?? "greenLeaves") : design.nature,
    petals: settings.petals ?? design.petals,
    petalFlower: settings.petalFlower ?? design.petalFlower,
    coverAnimation: settings.coverAnimation ?? design.coverAnimation,
    traditionId: preset.tradition,
    ornamentConfig,
    ...(settings.royalTexture === true || design.royalTexture === true
      ? { royalTexture: true as const }
      : null),
    /*
      A look that asks for the texture asks for the damask, which is what it
      was drawn with, unless it names another cloth. One that does not name
      the texture leaves the host's pattern as it was, with the texture
      itself.
    */
    ...(settings.royalTexture === true
      ? settings.royalTexturePattern !== undefined
        ? { royalTexturePattern: settings.royalTexturePattern }
        : null
      : design.royalTexturePattern !== undefined
        ? { royalTexturePattern: design.royalTexturePattern }
        : null),
    ...(namesFrame !== "lotus" ? { namesFrame } : null),
    ...(settings.dateReveal !== undefined
      ? { dateReveal: settings.dateReveal }
      : design.dateReveal === "scroll"
        ? { dateReveal: "simple" as const }
        : design.dateReveal !== undefined
          ? { dateReveal: design.dateReveal }
          : null),
  };
}

