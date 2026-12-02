/**
 * Mulmul's artwork: where each picture is, and where the words go on it.
 *
 * Every picture is in public/decor/mulmul/, made by scripts/cut-flowers.mjs
 * (the embroidered pieces, cut out of black velvet, and the two cloth tiles)
 * and scripts/mulmul-art.mjs (the cover, the hero, the film and the blank
 * book). Each is twice the size it is shown at.
 *
 * THE COVER, THE FILM AND THE HERO ARE ONE FRAME, 720 by 1280: cover.webp is
 * the film's first frame and hero.webp its last. Each is laid in the same box
 * (as wide as the card's first screen, up to 30rem, and as tall as the
 * screen) with object-fit: cover, so the film starts on the veil and ends on
 * the arch with nothing moving between them, and the cover fades onto the
 * card's hero, which is the same picture.
 *
 * Places on a picture are shares of its width and height.
 */
const DIR = "/decor/mulmul";

export const ART = {
  cover: `${DIR}/cover.webp`,
  hero: `${DIR}/hero.webp`,
  film: `${DIR}/opening-720.mp4`,
  petal: `${DIR}/petal.webp`,
  ivory: `${DIR}/bg-ivory.webp`,
  blush: `${DIR}/bg-blush.webp`,
  garland: `${DIR}/garland-divider.webp`,
  corner: `${DIR}/corner-spray.webp`,
  banner: `${DIR}/date-banner.webp`,
  rumaal: `${DIR}/note-rumaal.webp`,
  book: `${DIR}/venue-haveli-book.webp`,
  bookBlank: `${DIR}/venue-book-blank.webp`,
  blade: `${DIR}/pankha-blade.webp`,
  boxClosed: `${DIR}/dress-box-closed.webp`,
  boxOpen: `${DIR}/dress-box-open.webp`,
  potli: `${DIR}/rsvp-potli.webp`,
  replyCard: `${DIR}/rsvp-card.webp`,
  ring: `${DIR}/monogram-ring.webp`,
} as const;

/**
 * What the loader waits for before the cover shows: the veil and the arch
 * under it (with the fonts, which the shell always waits for). The film is
 * asked for once the cover is up.
 */
export const COVER_IMAGES: readonly string[] = [ART.cover, ART.hero];

/** The film's frame, which the cover and the hero share. */
export const FRAME = { width: 720, height: 1280 } as const;

/**
 * On the hero: the round medallion near the top of the arch (its empty
 * centre, and how wide that is), and the plain ivory inside the arch under
 * it, clear of the embroidered border on every side.
 */
export const MEDALLION = { x: 0.5, y: 0.336, size: 0.205 } as const;
export const ARCH = { top: 0.462, bottom: 0.775, left: 0.275, right: 0.725 } as const;

/**
 * The date banner (600 by 926): the cord and the brass rod, down to just
 * under the rod, which show while the banner is rolled up, and the plain
 * cloth between its borders, where the date is written.
 */
export const BANNER = {
  aspect: 600 / 926,
  head: 0.135,
  words: { top: 0.2, bottom: 0.74, left: 0.2, right: 0.8 },
} as const;

/** The rumaal (720 by 753), square enough to fold on its diagonal. */
export const RUMAAL = { aspect: 720 / 753 } as const;

/**
 * The haveli book (840 by 605).
 *
 * PAGE is its right page, a few pixels in from the paper's edges, the
 * quadrilateral scripts/mulmul-art.mjs paints over for venue-book-blank.webp:
 * the pop-up is the whole picture clipped to it, laid over the blank.
 *
 * LEFT_PAGE is the middle of the empty left page, which lies tilted: its top
 * edge runs at about 16 degrees and its sides lean about 25 degrees from
 * upright. The words are set in a box there turned and slanted to match
 * (rotate, then skewX), sized as shares of the book's width.
 */
export const BOOK = {
  aspect: 840 / 605,
  page: [
    [478 / 840, 79 / 605],
    [803 / 840, 130 / 605],
    [757 / 840, 516 / 605],
    [338 / 840, 433 / 605],
  ],
  /* Where the pop-up stands on the page: the foot of the courtyard, as it would be hinged there. */
  hinge: { x: 0.66, y: 0.79 },
  leftPage: { x: 0.318, y: 0.356, width: 0.27, height: 0.33, turn: 16.5, slant: -8.5 },
} as const;

/** The fan blade (250 by 400): the foot of its bamboo handle, which every blade turns about. */
export const BLADE = { aspect: 250 / 400, pivot: { x: 0.484, y: 0.995 } } as const;

/** The potli (440 by 627): the card peeking from it is above `mouth`, and centred on `card`. */
export const POTLI = {
  aspect: 440 / 627,
  mouth: 0.3,
  card: { x: 0.53, y: 0.15, width: 0.6, turn: 9 },
} as const;

/** The reply card (600 by 836), drawn round the form as a border image: its embroidered edge, in the picture's pixels. */
export const REPLY_CARD = { slice: 92 } as const;

/** The monogram ring (480 by 479): its empty centre, as a share of its width. */
export const RING = { inner: 0.5 } as const;

/** The two boxes (520 by 388, one frame for both). */
export const BOX = { aspect: 520 / 388 } as const;
