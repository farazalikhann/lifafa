import type { Metadata } from "next";
import type { ReactElement } from "react";
import WishesLanding from "@/components/wish/landing/WishesLanding";
import { WISH_PRICE_PAISE, formatPriceRs } from "@/lib/pricing";
import { marketingShare, WISHES_SHARE_IMAGE } from "@/lib/shareImage";

const PRICE = formatPriceRs(WISH_PRICE_PAISE);
const TITLE = "Lifafa | Birthday wishes they open with one tap";
const DESCRIPTION = `Make a birthday surprise with your photos, the reasons they matter to you and a letter, and send it as one private link on WhatsApp. It can open at midnight on their birthday. ${PRICE}, one-time.`;

/*
  For search engines: its own title, description and preview picture
  (public/share/wishes.png), one canonical address, and a place in
  app/sitemap.ts. The title is absolute, like the home page's.
*/
export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/wishes" },
  ...marketingShare(TITLE, DESCRIPTION, "/wishes", WISHES_SHARE_IMAGE),
};

/** /wishes: the birthday wishes landing page (components/wish/landing/WishesLanding.tsx). Static. */
export default function WishesPage(): ReactElement {
  return <WishesLanding />;
}
