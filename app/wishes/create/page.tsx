import type { Metadata, Viewport } from "next";
import type { ReactElement } from "react";
import { notFound, redirect } from "next/navigation";
import WishViewContent from "@/components/analytics/WishViewContent";
import WishEditor, { type WishEditSource } from "@/components/wish/editor/WishEditor";
import { WISH_PRICE_PAISE } from "@/lib/pricing";
import { currentMakerId, ownWish, wishPhotoUrls } from "@/lib/wish/server";

type Query = Record<string, string | string[] | undefined>;

export const metadata: Metadata = {
  title: "Make a birthday wish · Lifafa",
  description: "Make a birthday wish: names, photos, reasons and a letter, in one private link.",
  /* An editor, not a page to arrive on from a search: /wishes and /wishes/demo are (app/sitemap.ts). */
  robots: { index: false, follow: false },
};

/* The phone's own bar in the header's wine. */
export const viewport: Viewport = { themeColor: "#2b0a17" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const one = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value);

/**
 * /wishes/create: the birthday wish editor (components/wish/editor/WishEditor.tsx).
 * Open to anyone, signed in or not; the draft lives in the browser.
 *
 * ?edit=<id> opens one of the signed-in maker's saved wishes (someone else's
 * is not found); ?save=1 is the way back from signing in to save.
 * ViewContent for the ads (birthday_wish), once per tab.
 */
export default async function WishCreatePage({ searchParams }: { searchParams: Promise<Query> }): Promise<ReactElement> {
  const query = await searchParams;
  const editId = one(query.edit);
  const resumeSave = one(query.save) === "1";
  let edit: WishEditSource | null = null;

  if (editId !== undefined) {
    if (!UUID.test(editId)) {
      notFound();
    }

    if ((await currentMakerId()) === null) {
      redirect(`/login?redirectTo=${encodeURIComponent(`/wishes/create?edit=${editId}${resumeSave ? "&save=1" : ""}`)}`);
    }

    const wish = await ownWish(editId);

    if (wish === null) {
      notFound();
    }

    edit = {
      id: wish.id,
      updatedAt: wish.updatedAt,
      stored: wish.stored,
      photoUrls: Object.fromEntries(await wishPhotoUrls(wish)),
    };
  }

  return (
    <>
      <WishEditor key={editId ?? "new"} edit={edit} resumeSave={resumeSave} />
      <WishViewContent pricePaise={WISH_PRICE_PAISE} />
    </>
  );
}
