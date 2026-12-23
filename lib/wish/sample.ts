import { LETTER_TEMPLATES, type WishData } from "@/lib/wish/wish";

/** A drawn stand-in photo: two people on a hill under the sun, in the given colours. */
function samplePhoto(sky: string, ground: string, sun: string, hill: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky}"/><stop offset="1" stop-color="${ground}"/></linearGradient></defs><rect width="300" height="300" fill="url(#g)"/><circle cx="210" cy="110" r="38" fill="${sun}"/><path d="M0 220 Q80 170 160 210 T300 200 V300 H0Z" fill="${hill}"/><path d="M0 250 Q100 220 190 255 T300 245 V300 H0Z" fill="${hill}" opacity=".7"/><circle cx="118" cy="214" r="9" fill="#2b0a17"/><rect x="111" y="222" width="14" height="22" rx="6" fill="#2b0a17"/><circle cx="140" cy="216" r="8" fill="#2b0a17"/><rect x="134" y="223" width="12" height="20" rx="6" fill="#2b0a17"/></svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * The three drawn sample photos, by number. A wish that keeps one stores
 * "sample:<n>" in place of a file (lib/wish/stored.ts), so what was
 * previewed is what is saved.
 */
export const SAMPLE_PHOTOS: readonly { src: string; caption: string }[] = [
  { src: samplePhoto("#ffb3c6", "#ff7a9c", "#fff1c1", "#7a1a3a"), caption: "Our first chai together" },
  { src: samplePhoto("#a8d8ff", "#5a8fd8", "#ffffff", "#163a5c"), caption: "That rainy evening" },
  { src: samplePhoto("#ffd8a8", "#ff9a5c", "#fff4d6", "#5a250c"), caption: "Goa trip, finally" },
];

/** The picture behind "sample:<n>", or null for anything else. */
export function samplePhotoSrc(ref: string): string | null {
  const match = /^sample:([1-3])$/.exec(ref);

  return match === null ? null : SAMPLE_PHOTOS[Number(match[1]) - 1].src;
}

/** The sample wish on /wishes/demo, and where the editor starts: Ayesha's 21st, from Rehan. */
export const SAMPLE_WISH: WishData = {
  to: "Ayesha",
  from: "Rehan",
  age: 21,
  date: null,
  theme: "gulab",
  music: "lori",
  photos: SAMPLE_PHOTOS,
  reasons: ["Your laugh is my favourite sound", "You understand me without a word", "You are the first one there when life gets hard"],
  letter: LETTER_TEMPLATES.hing("Ayesha"),
};
