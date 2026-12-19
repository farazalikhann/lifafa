"use client";

import type { ReactElement } from "react";
import { HeldImg } from "@/components/card/HeldArt";
import { useCardStill } from "@/hooks/useCardStill";
import { cardStoryPhotos } from "@/lib/cardStoryPhotos";
import styles from "@/templates/monisha-ivory/ivory.module.css";
import { SectionHead } from "@/templates/monisha-ivory/Motifs";
import { ivoryCopy, type IvoryFonts } from "@/templates/monisha-ivory/shared";
import { useCarousel } from "@/templates/monisha-ivory/useCarousel";
import { useEnter } from "@/templates/monisha-ivory/useEnter";
import type { CardConfig, CardLanguage } from "@/types/card";

/**
 * Our Story: the couple's own photographs, each in a crimson and gold arch,
 * to swipe. The photographs are the card's (CardConfig.storyPhotos), set by
 * Lifafa; a card with none has no such section.
 */
export default function MonishaIvoryStory({
  config,
  language,
  fonts,
}: {
  config: CardConfig;
  language: CardLanguage;
  fonts: IvoryFonts;
}): ReactElement | null {
  const { ref, entered } = useEnter<HTMLElement>();
  const still = useCardStill();
  const photos = cardStoryPhotos(config);
  const { ref: row, active, goTo } = useCarousel(photos.length);

  if (photos.length === 0) {
    return null;
  }

  const copy = ivoryCopy(language);

  return (
    <section ref={ref} className={`${styles.carouselSection} ${styles.reveal} ${entered ? styles.revealIn : ""}`}>
      <SectionHead kicker={copy.moments} fonts={fonts}>
        {copy.ourStory}
      </SectionHead>

      <div
        ref={row}
        className={`${styles.carousel} ${still ? styles.carouselStill : ""} ${photos.length === 1 ? styles.carouselOne : ""}`}
        role="group"
        aria-label={copy.ourStory}
        tabIndex={photos.length > 1 && !still ? 0 : undefined}
      >
        {photos.map((photo) => (
          <figure key={photo.src} className={styles.photoCard}>
            <div className={styles.photoArch}>
              <HeldImg
                src={photo.src}
                alt={photo.alt}
                loading="lazy"
                decoding="async"
                draggable={false}
                className={styles.photo}
                style={{ objectPosition: photo.position }}
              />
            </div>
          </figure>
        ))}
      </div>

      {photos.length > 1 && !still ? (
        <div className={styles.dots}>
          {photos.map((photo, index) => (
            <button
              key={photo.src}
              type="button"
              className={`${styles.dot} ${index === active ? styles.dotActive : ""}`}
              aria-label={`${copy.ourStory} ${index + 1}`}
              aria-current={index === active ? "true" : undefined}
              onClick={() => goTo(index)}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}
