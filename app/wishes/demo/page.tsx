import type { Metadata, Viewport } from "next";
import type { ReactElement } from "react";
import Link from "next/link";
import WishViewContent from "@/components/analytics/WishViewContent";
import WishPlayer from "@/components/wish/WishPlayer";
import styles from "@/components/wish/wish.module.css";
import { WISH_PRICE_PAISE, formatPriceRs } from "@/lib/pricing";
import { marketingShare, WISHES_SHARE_IMAGE } from "@/lib/shareImage";
import { SAMPLE_WISH } from "@/lib/wish/sample";
import { WISH_MUSIC_IDS, WISH_THEME_IDS, WISH_THEMES, type WishData, type WishMusicId, type WishThemeId } from "@/lib/wish/wish";

type Query = Record<string, string | string[] | undefined>;

const TITLE = "Birthday wish sample · Lifafa";
const DESCRIPTION = `A sample birthday wish on Lifafa: a bow and arrow, candles, memory stars, lanterns, a letter and a finale. Make yours for ${formatPriceRs(WISH_PRICE_PAISE)}.`;

/*
  For search engines too: the product shown working, linked from /wishes and
  in the sitemap. One address for every look (?theme= and the rest are only
  ways of looking at it), so the canonical drops the query.
*/
export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/wishes/demo" },
  ...marketingShare(TITLE, DESCRIPTION, "/wishes/demo", WISHES_SHARE_IMAGE),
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
 *
 * Under the player, always in view, "Make yours for Rs 149" to the editor: a
 * row of the player's own column (WishPlayer's footer), so it covers none of
 * its buttons. The finale's "Apna lifafa banao" goes there too, and "Band
 * karo" back to /wishes. ViewContent for the ads (birthday_wish).
 */
export default async function WishDemoPage({ searchParams }: { searchParams: Promise<Query> }): Promise<ReactElement> {
  return (
    <>
      <WishPlayer
        wish={demoWish(await searchParams)}
        closeHref="/wishes"
        createHref="/wishes/create"
        reply={{ kind: "demo" }}
        footer={
          <div className={styles.demoBar} lang="en" data-wish-demo-bar="">
            <Link href="/wishes/create" prefetch={false} className={styles.demoBarLink}>
              Make yours for {formatPriceRs(WISH_PRICE_PAISE)}
            </Link>
          </div>
        }
      />
      <WishViewContent pricePaise={WISH_PRICE_PAISE} />
    </>
  );
}
