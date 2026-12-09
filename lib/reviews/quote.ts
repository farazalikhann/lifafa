/**
 * A review cut to one short line, for the ticker on /create (about 70
 * characters) and the line in a live demo's bar (about 60).
 *
 * Plain module with no server imports, so it can be checked on its own; the
 * pages call it on the server (lib/reviews/pinned.ts).
 *
 * Line breaks and runs of spaces become one space. A text no longer than
 * `max` characters is kept whole. A longer one is cut at the last space
 * within its first `max` characters, so no word is broken, unless that space
 * would lose more than a third of the line (one long word), when it is cut at
 * `max`. Punctuation and spaces left dangling at the cut go, and "…" ends it.
 *
 * Characters are counted as a reader sees them (grapheme clusters), so a
 * Hindi letter with its vowel sign or an emoji is never split in two.
 */

/** The ticker on /create's gallery. */
export const TICKER_QUOTE_MAX = 70;

/** The line in a live demo's bar, which shares the phone's width with stars and a name. */
export const DEMO_QUOTE_MAX = 60;

const ELLIPSIS = "…";

/** Left at the end of a cut, these read as a slip: "loved it,…". */
const DANGLING = /[\s,;:.!?\-–—(“”"'‘’]+$/u;

const graphemes = new Intl.Segmenter("en", { granularity: "grapheme" });

export function cutQuote(text: string, max: number): string {
  const flat = text.replace(/\s+/gu, " ").trim();
  const pieces = Array.from(graphemes.segment(flat), (part) => part.segment);

  if (pieces.length <= max) {
    return flat;
  }

  const head = pieces.slice(0, max);
  const space = head.lastIndexOf(" ");
  const kept = space >= Math.ceil(max * (2 / 3)) ? head.slice(0, space) : head;
  const cut = kept.join("").replace(DANGLING, "");

  return `${cut.length > 0 ? cut : head.join("").trimEnd()}${ELLIPSIS}`;
}
