import type { Metadata, Viewport } from "next";
import type { ReactElement } from "react";
import WishPlayer from "@/components/wish/WishPlayer";
import { SAMPLE_WISH } from "@/lib/wish/sample";
import { WISH_MUSIC_IDS, WISH_THEME_IDS, WISH_THEMES, type WishData, type WishMusicId, type WishThemeId } from "@/lib/wish/wish";

type Query = Record<string, string | string[] | undefined>;

export const metadata: Metadata = {
  title: "Birthday wish demo · Lifafa",
  description: "A sample birthday wish on Lifafa: a bow and arrow, candles, memories, lanterns, a letter and a finale.",
  /* Not for search engines yet, and nothing on the site links here. */
  robots: { index: false, follow: false },
};

const one = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value);

/**
 * The sample wish, with a few switches for looking at it every way (none is
 * needed): ?theme=gulab|samundar|shaam, ?music=lori|masti|sukoon,
 * ?date=YYYY-MM-DD for a birthday ahead (the countdown and the peek),
 * ?photos=0 and ?reasons=0 to leave those scenes out.
 */
function demoWish(query: Query): WishData {
  const theme = one(query.theme);
  const music = one(query.music);
  const date = one(query.date);

  return {
    ...SAMPLE_WISH,
    theme: WISH_THEME_IDS.includes(theme as WishThemeId) ? (theme as WishThemeId) : SAMPLE_WISH.theme,
    music: WISH_MUSIC_IDS.includes(music as WishMusicId) ? (music as WishMusicId) : SAMPLE_WISH.music,
    date: date !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : SAMPLE_WISH.date,
    photos: one(query.photos) === "0" ? [] : SAMPLE_WISH.photos,
    reasons: one(query.reasons) === "0" ? [] : SAMPLE_WISH.reasons,
  };
}

export async function generateViewport({ searchParams }: { searchParams: Promise<Query> }): Promise<Viewport> {
  /* The phone's own bar in the sky's colour. */
  return { themeColor: WISH_THEMES[demoWish(await searchParams).theme].pb };
}

/**
 * /wishes/demo: the birthday wish experience with sample content (Ayesha's
 * 21st, from Rehan), as the birthday person would see it. Nothing is saved.
 */
export default async function WishDemoPage({ searchParams }: { searchParams: Promise<Query> }): Promise<ReactElement> {
  return <WishPlayer wish={demoWish(await searchParams)} closeHref="/wishes" createHref="/wishes" />;
}
