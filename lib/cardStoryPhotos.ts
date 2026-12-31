import type { CardConfig, CardPhotoPlace } from "@/types/card";
import type { CoverAnimationOption } from "@/types/coverAnimation";

/**
 * A card's own photographs (CardConfig.storyPhotos), safe to draw.
 *
 * Only two places are drawn from: this site's /card-art/, and the public side
 * of this project's own Supabase Storage, where a family's photographs go so
 * they are never in the code. The field is set by Lifafa per card, and a
 * stored value that points anywhere else is left out rather than loaded into
 * a guest's page.
 */

export interface StoryPhoto {
  src: string;
  alt: string;
  /** CSS object-position: which part of the picture the arch keeps. */
  position: string;
  /** The template's own picture it stands in for; null for one of the card's own. */
  place: CardPhotoPlace | null;
}

const PLACES: readonly CardPhotoPlace[] = ["first", "venue", "closing"];
const MAX_PHOTOS = 12;
const SITE_PREFIX = "/card-art/";
const STORAGE_PATH = "/storage/v1/object/public/";
/* Two of a percentage or a side, and nothing else that CSS would read. */
const POSITION = /^(?:\d{1,3}%|left|center|right|top|bottom)(?: (?:\d{1,3}%|left|center|right|top|bottom))?$/;
const DEFAULT_POSITION = "center 25%";

/** Whether an address is one of the two places a card's own photographs are drawn from. */
export function isOurs(src: string): boolean {
  if (src.includes("..")) {
    return false;
  }

  if (src.startsWith(SITE_PREFIX)) {
    return true;
  }

  const project = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "") ?? "";

  return project.length > 0 && src.startsWith(`${project}${STORAGE_PATH}`);
}

export function cardStoryPhotos(config: Pick<CardConfig, "storyPhotos">): readonly StoryPhoto[] {
  const stored: unknown = config.storyPhotos;

  if (!Array.isArray(stored)) {
    return [];
  }

  return stored
    .flatMap((photo: unknown): StoryPhoto[] => {
      if (typeof photo !== "object" || photo === null) {
        return [];
      }

      const { src, alt, position, place } = photo as Record<string, unknown>;

      return typeof src === "string" && isOurs(src)
        ? [
            {
              src,
              alt: typeof alt === "string" ? alt : "",
              position: typeof position === "string" && POSITION.test(position) ? position : DEFAULT_POSITION,
              place: PLACES.find((known) => known === place) ?? null,
            },
          ]
        : [];
    })
    .slice(0, MAX_PHOTOS);
}

/** The card's own picture for one of the template's places, or null where the template's own is drawn. */
export function storyPhotoAt(config: Pick<CardConfig, "storyPhotos">, place: CardPhotoPlace): StoryPhoto | null {
  return cardStoryPhotos(config).find((photo) => photo.place === place) ?? null;
}

/**
 * A template's cover, waiting for the card's own first picture in place of the
 * template's (CoverArt.cardPicture): the loader stays up until that one is in,
 * and the other is never asked for. The same option where there is nothing to
 * change. Its lists are made once, because the shell's wait is keyed to them.
 */
export function coverWithOwnPicture(
  option: CoverAnimationOption | undefined,
  src: string | undefined,
): CoverAnimationOption | undefined {
  const art = option?.art;

  if (option === undefined || art === undefined || src === undefined) {
    return option;
  }

  const swapped = [false, true].map((isLight) => {
    const own = art(isLight);

    return own?.cardPicture === undefined
      ? own
      : { ...own, images: own.images.map((image) => (image === own.cardPicture ? src : image)) };
  });

  return { ...option, art: (isLight) => swapped[isLight ? 1 : 0] };
}
