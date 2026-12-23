import type { Metadata } from "next";
import { DEFAULT_SITE_ORIGIN } from "@/lib/siteUrl";

/**
 * The brand's link preview (public/og-image.png): the logo and the line under
 * it, for the landing page, the design gallery and the policy and contact
 * pages. An absolute address on the canonical domain, so every scraper
 * fetches the one image whichever deployment it found the link on.
 *
 * NOT in the root layout's metadata. Metadata is inherited, and an invitation
 * link (/i) decides its own preview: the card's image once it is paid and only
 * a plain wordmark before, so no event detail shows for an unpaid invitation.
 *
 * The same picture is app/opengraph-image.png, the Open Graph image for pages
 * that name none (the dashboard, sign-in). Every /i page names its own, which
 * replaces it, and a new /i branch must too. There is deliberately no
 * app/twitter-image.png: /i sets no Twitter tags, so it would inherit that one
 * and X would show the brand instead of the card.
 */
export const BRAND_SHARE_IMAGE = {
  url: `${DEFAULT_SITE_ORIGIN}/og-image.png`,
  width: 1200,
  height: 630,
  alt: "Lifafa, wedding invitations that tell you who is coming",
} as const;

/**
 * Birthday wishes' own preview (public/share/wishes.png), for /wishes and its
 * sample: the headline beside the wish's first screen.
 */
export const WISHES_SHARE_IMAGE = {
  url: `${DEFAULT_SITE_ORIGIN}/share/wishes.png?v=2`,
  width: 1200,
  height: 630,
  alt: "Lifafa birthday wishes: a birthday surprise they open with one tap",
} as const;

/**
 * The preview of a birthday person's link, /w/<code> (public/share/wish-link.png):
 * the same picture for every wish, a heart and "A lifafa is waiting for you",
 * with no name, photo or date, so a link pasted into a chat gives nothing away
 * before it is opened.
 */
export const WISH_LINK_SHARE_IMAGE = {
  url: `${DEFAULT_SITE_ORIGIN}/share/wish-link.png?v=2`,
  width: 1200,
  height: 630,
  alt: "A lifafa is waiting for you",
} as const;

type ShareImage = typeof BRAND_SHARE_IMAGE | typeof WISHES_SHARE_IMAGE | typeof WISH_LINK_SHARE_IMAGE;

/** Open Graph and Twitter tags for a marketing page, with the brand image unless another is given. */
export function marketingShare(
  title: string,
  description: string,
  path: string,
  image: ShareImage = BRAND_SHARE_IMAGE,
): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: {
      type: "website",
      siteName: "Lifafa",
      title,
      description,
      url: path,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

/**
 * The tags for a birthday person's link: WISH_LINK_SHARE_IMAGE and the words
 * given, no address (it names the wish) and nothing of the wish itself.
 */
export function wishLinkShare(title: string, description: string): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: {
      type: "website",
      siteName: "Lifafa",
      title,
      description,
      images: [WISH_LINK_SHARE_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [WISH_LINK_SHARE_IMAGE],
    },
  };
}
