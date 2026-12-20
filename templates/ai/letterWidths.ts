import type { FontPairId } from "@/types/style";

/**
 * How wide a name will be drawn in a names face, worked out from its letters,
 * so the first screen can be set at its final size from the server's own HTML
 * and never be refitted in front of a guest.
 *
 * The figures are each letter's own width in hundredths of the type size, read
 * off the faces as Chrome draws them. Added up, a name comes within a few
 * percent of the drawn one (MARGIN).
 */
interface FaceWidths {
  /** A to Z, then a to z. */
  capitals: string;
  small: string;
  space: number;
  /** The pair's Devanagari face beside Amita, which the Hindi figures below were read off. */
  devanagari: number;
}

const FACES: Partial<Record<FontPairId, FaceWidths>> = {
  /* Great Vibes, and Amita on a Hindi card. */
  royal: {
    capitals: "72 105 71 105 82 105 70 140 92 97 120 72 134 104 73 92 76 103 93 93 95 98 135 79 96 68",
    small: "36 33 26 37 26 19 40 34 18 18 36 21 51 34 34 34 35 26 27 20 36 31 50 33 38 34",
    space: 17,
    devanagari: 1,
  },
  /* Parisienne, and Tillana on a Hindi card. */
  romantic: {
    capitals: "114 101 64 98 65 79 71 108 74 62 116 83 121 102 77 88 74 106 86 76 116 108 136 125 99 74",
    small: "44 35 34 45 36 26 45 42 18 27 42 28 66 50 36 40 45 29 27 27 43 35 49 47 43 37",
    space: 29,
    devanagari: 0.79,
  },
  /* Pinyon Script, and Amita on a Hindi card. */
  graceful: {
    capitals: "80 80 63 79 48 61 53 85 65 60 84 75 94 72 55 63 70 86 51 55 50 50 84 85 63 78",
    small: "42 38 33 44 32 33 45 44 22 19 42 22 70 51 37 42 46 33 29 21 43 40 56 44 44 34",
    space: 25,
    devanagari: 1,
  },
};

/** For a pair with no figures here: the widest of those above. */
const WIDEST = "romantic" as const;

/** Letters join and lean into each other a little differently in every name. */
const MARGIN = 1.04;

const HALANT = "\u094D";
const RA = "\u0930";

/** A Hindi name in Amita: whole letters, half ones, and the vowel signs that stand beside a letter. */
function devanagariWidth(letters: readonly string[], at: number): number {
  const letter = letters[at] ?? "";

  if (/[\u093E\u093F\u0940\u0949-\u094C\u0903]/.test(letter)) {
    return 35;
  }

  if (/\p{M}/u.test(letter)) {
    return 0;
  }

  if (letters[at + 1] === HALANT) {
    /* A half letter; ra before another is a stroke over it. */
    return letter === RA ? 0 : 42;
  }

  if (letters[at - 1] === HALANT && letter === RA) {
    /* Ra after another is a stroke under it. */
    return 6;
  }

  return /[\u0905-\u0914]/.test(letter) ? 100 : 69;
}

/** The width of a line of the names, in ems. */
export function nameWidth(text: string, pair: FontPairId): number {
  const face = FACES[pair] ?? FACES[WIDEST];

  if (face === undefined) {
    return text.length;
  }

  const capitals = face.capitals.split(" ").map(Number);
  const small = face.small.split(" ").map(Number);
  const letters = Array.from(text.normalize("NFC"));
  const average = 50;

  const total = letters.reduce((sum, letter, at) => {
    if (/\s/.test(letter)) {
      return sum + face.space;
    }

    if (/[\u0900-\u097F]/.test(letter)) {
      return sum + devanagariWidth(letters, at) * face.devanagari;
    }

    /* An accented letter is as wide as the letter under the accent. */
    const plain = letter.normalize("NFD").charAt(0);
    const code = plain.charCodeAt(0);

    if (code >= 65 && code <= 90) {
      return sum + (capitals[code - 65] ?? average);
    }

    if (code >= 97 && code <= 122) {
      return sum + (small[code - 97] ?? average);
    }

    return sum + average;
  }, 0);

  return (total / 100) * MARGIN;
}
