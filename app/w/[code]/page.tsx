import type { Metadata, Viewport } from "next";
import { cache, type CSSProperties, type ReactElement } from "react";
import { notFound } from "next/navigation";
import WishPlayer from "@/components/wish/WishPlayer";
import { HEART_PATH } from "@/components/wish/scenes/types";
import styles from "@/components/wish/wish.module.css";
import { isValidInviteCode } from "@/lib/inviteCode";
import { wishLinkShare } from "@/lib/shareImage";
import { currentMakerId, playableWish, wishByCode, type SavedWish } from "@/lib/wish/server";
import { WISH_THEMES } from "@/lib/wish/wish";

export const dynamic = "force-dynamic";

const TITLE = "Tumhare liye ek lifafa hai";
const DESCRIPTION = "Kisi ne tumhare liye ek birthday wish banayi hai.";

/*
  The same words and picture for every wish, and nothing of it: a link pasted
  into a chat shows no name, photo or date before it is opened
  (lib/shareImage.ts's WISH_LINK_SHARE_IMAGE, and no og:url, which would name
  the wish). Never in a search engine.
*/
export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  robots: { index: false, follow: false, nocache: true },
  ...wishLinkShare(TITLE, DESCRIPTION),
};

/** Who sees what: the wish, the maker's preview of it, or the page saying it is not ready. */
type View = { kind: "wish" | "preview"; wish: SavedWish } | { kind: "not-ready" };

/** Read once a request, for the page and its viewport both. Null: no such wish. */
const viewFor = cache(async (code: string): Promise<View | null> => {
  if (!isValidInviteCode(code)) {
    return null;
  }

  const wish = await wishByCode(code);

  if (wish === null) {
    return null;
  }

  if (wish.isPaid) {
    return { kind: "wish", wish };
  }

  /* Not paid for yet: only its maker, signed in, sees it. */
  return (await currentMakerId()) === wish.hostId ? { kind: "preview", wish } : { kind: "not-ready" };
});

export async function generateViewport({ params }: { params: Promise<{ code: string }> }): Promise<Viewport> {
  const view = await viewFor((await params).code);

  return { themeColor: WISH_THEMES[view !== null && view.kind !== "not-ready" ? view.wish.stored.theme : "gulab"].pb };
}

/** For anyone but its maker while it is not paid for: the night sky, and that it is not ready. */
function NotReady(): ReactElement {
  const theme = WISH_THEMES.gulab;

  return (
    <main
      className={`${styles.player} ${styles.notReady}`}
      lang="hi-Latn"
      style={{ "--pb": theme.pb, "--pb2": theme.pb2, "--pi": theme.pi, "--pa": theme.pa, "--ps": theme.ps } as CSSProperties}
    >
      <svg className={styles.notReadyHeart} viewBox="100 30 100 90" aria-hidden="true">
        <path d={HEART_PATH} fill={theme.pa} />
      </svg>
      <h1>Ye lifafa abhi tayyar nahi hai</h1>
      <p>Jisne ise banaya hai, unhone abhi share nahi kiya. Thodi der baad dobara kholna.</p>
    </main>
  );
}

/**
 * /w/<code>: the birthday person's page, their wish in full (WishPlayer).
 * Read with the service key (lib/wish/server.ts), so the page decides who
 * sees it: anyone once it is paid for; before that only its maker, signed in,
 * with a strip saying it is not shared yet. On a paid wish the finale's
 * reactions and reply are saved and its maker told (lib/wish/replyActions.ts),
 * unless the one tapping is the maker. Never Clarity, the pixel or the
 * WhatsApp button (lib/clarity.ts, lib/metaPixel.ts, components/help/WhatsAppFloat.tsx).
 */
export default async function WishLinkPage({ params }: { params: Promise<{ code: string }> }): Promise<ReactElement> {
  const view = await viewFor((await params).code);

  if (view === null) {
    notFound();
  }

  if (view.kind === "not-ready") {
    return <NotReady />;
  }

  /* Paid: the birthday person's replies are saved; the maker's own taps on their own link never are. */
  const [wish, own] = await Promise.all([
    playableWish(view.wish),
    view.kind === "wish" ? currentMakerId().then((id) => id === view.wish.hostId) : Promise.resolve(false),
  ]);

  return view.kind === "preview" ? (
    <WishPlayer
      wish={wish}
      closeHref={`/wishes/${view.wish.id}`}
      createHref={null}
      notice="Preview, abhi share nahi hua"
      reply={{ kind: "preview" }}
    />
  ) : (
    <WishPlayer
      wish={wish}
      closeHref="/"
      createHref="/wishes/create"
      reply={own ? { kind: "own" } : { kind: "send", code: view.wish.code }}
    />
  );
}
