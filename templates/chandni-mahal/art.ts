/**
 * Chandni Mahal's artwork: where each picture is, and where the words go on
 * it.
 *
 * Every picture is in public/decor/chandni-mahal/, made by
 * scripts/cut-flowers.mjs (the cut-outs, from a pure black, and the night
 * tile) and scripts/chandni-mahal-art.mjs (the cover, the hero, the film and
 * the three scenes used whole). Each is about twice the size it is shown at.
 *
 * THE COVER, THE FILM AND THE HERO ARE ONE FRAME, 720 by 1280: cover.webp is
 * the film's first frame and hero.webp its last. Each is laid in the same box
 * (as wide as the card's first screen, up to 30rem, and as tall as the
 * screen) with object-fit: cover, so the film starts on the closed gates and
 * ends on the open ones with nothing moving between them, and the cover fades
 * onto the card's hero, which is the same picture.
 *
 * Places on a picture are shares of its width and height.
 */
const DIR = "/decor/chandni-mahal";

export const ART = {
  cover: `${DIR}/cover.webp`,
  hero: `${DIR}/hero.webp`,
  film: `${DIR}/opening-720.mp4`,
  /* The loader's one brass lantern, and the hero's three. */
  lantern: `${DIR}/lantern.webp`,
  lanterns: `${DIR}/lanterns.webp`,
  night: `${DIR}/night-texture.webp`,
  roses: `${DIR}/roses.webp`,
  arch: `${DIR}/arch.webp`,
  fireworks: `${DIR}/fireworks.webp`,
  jharokha: `${DIR}/jharokha.webp`,
  lake: `${DIR}/venue-lake.webp`,
  steps: `${DIR}/candle-steps.webp`,
  closing: `${DIR}/closing.webp`,
} as const;

/**
 * What the loader waits for before the cover shows: the closed gates and the
 * open ones under them (with the fonts, which the shell always waits for).
 * The film is asked for once the cover is up.
 */
export const COVER_IMAGES: readonly string[] = [ART.cover, ART.hero];

/** The film's frame, which the cover and the hero share. */
export const FRAME = { width: 720, height: 1280 } as const;

/**
 * THE GATES on the cover: the two carved leaves inside their dark arch, from
 * the foot of the left jamb up the cusped arch to its apex and down again,
 * meeting on the middle line. `box` is the pair's bounding box on the frame;
 * `leaf` is the left leaf's outline as shares of its own half of that box
 * (the right leaf is its mirror). Where the film cannot play, the leaves are
 * cut out of the cover along this line and swung open on their hinges.
 */
export const GATES = {
  box: { left: 0.25, right: 0.75, top: 0.3297, bottom: 0.736 },
  leaf: [
    [0, 1],
    [0, 0.3615],
    [0.0556, 0.275],
    [0.15, 0.2115],
    [0.25, 0.15],
    [0.372, 0.1154],
    [0.528, 0.0827],
    [0.694, 0.048],
    [0.844, 0.0154],
    [1, 0],
    [1, 1],
  ],
} as const;

/** The two lanterns on the palace wall, either side of the gates: their glass, which glows while the cover waits. */
export const WALL_LANTERNS: readonly { x: number; y: number }[] = [
  { x: 0.155, y: 0.472 },
  { x: 0.845, y: 0.472 },
];

/** A few of the stars over the dome, which twinkle while the cover waits. */
export const STARS: readonly { x: number; y: number; size: number; delay: number }[] = [
  { x: 0.139, y: 0.035, size: 0.016, delay: 0 },
  { x: 0.257, y: 0.059, size: 0.012, delay: 1.3 },
  { x: 0.715, y: 0.043, size: 0.016, delay: 0.6 },
  { x: 0.903, y: 0.048, size: 0.012, delay: 2.1 },
  { x: 0.75, y: 0.108, size: 0.011, delay: 1.7 },
  { x: 0.104, y: 0.131, size: 0.012, delay: 2.6 },
];

/**
 * On the hero: the bright doorway between the open gates. `words` is the
 * plain lit wall over the floral arch inside, where the line and the names
 * are written (allowed down over the arch's crown for a long name);
 * `threshold` is the marble floor at the doorway's foot, where the date is;
 * `dome` is the sky over the dome, where the sparkles burst once.
 */
export const DOORWAY = {
  words: { left: 0.345, right: 0.655, top: 0.372, bottom: 0.53 },
  threshold: { left: 0.33, right: 0.67, top: 0.69, bottom: 0.765 },
  dome: { x: 0.5, y: 0.115 },
} as const;

/**
 * The jharokha (860 by 1401): the plain cream panel inside the balcony's
 * carved arch, clear of the carving above, the roses' vine at its lower
 * right and the pillar at its right, where the hosts' note is written.
 */
export const JHAROKHA = {
  aspect: 860 / 1401,
  panel: { left: 0.155, right: 0.595, top: 0.262, bottom: 0.7 },
} as const;

/**
 * One arch (600 by 704), cut out of black with its middle left clear: the
 * card lays its own night there (`fill`, a little larger than the opening,
 * hidden under the carving at its edges) and writes the function in it
 * (`words`, below the pointed crown, clear of the rope moulding).
 *
 * LIGHTS are the brightest of the fairy lights strung on it, which twinkle.
 */
export const ARCH = {
  aspect: 600 / 704,
  fill: { left: 0.285, right: 0.715, top: 0.245, bottom: 0.985 },
  words: { left: 0.312, right: 0.688, top: 0.37, bottom: 0.955 },
  lights: [
    [0.542, 0.072],
    [0.412, 0.087],
    [0.153, 0.31],
    [0.847, 0.311],
    [0.92, 0.398],
    [0.117, 0.399],
    [0.137, 0.479],
    [0.068, 0.648],
    [0.913, 0.656],
    [0.152, 0.672],
    [0.877, 0.736],
    [0.122, 0.737],
    [0.123, 0.827],
    [0.875, 0.827],
  ],
} as const;

/** The lake palace (860 by 1068), whose dark water at its foot carries the venue's words. */
export const LAKE = { aspect: 860 / 1068 } as const;

/** The candle-lit steps (900 by 502), on black, the band the reply card stands on. */
export const STEPS = { aspect: 900 / 502 } as const;

/**
 * The closing fireworks (720 by 1290), under the last words: `bloom` is
 * where the fireworks cut-out bursts once more, in the calm sky between the
 * bursts at its head (its left edge, its top and its width, as shares of the
 * picture's width and height).
 */
export const CLOSING = {
  aspect: 720 / 1290,
  bloom: { left: 0.2, top: 0.054, width: 0.5 },
} as const;

/** The fireworks cut-out (520 by 776), and where its bursts meet. */
export const FIREWORKS = { aspect: 520 / 776 } as const;

/** The three lanterns (300 by 624), hung from the top edge. */
export const LANTERNS = { aspect: 300 / 624 } as const;

/** The roses (310 by 320), a spray into a corner at their top left. */
export const ROSES = { aspect: 310 / 320 } as const;
