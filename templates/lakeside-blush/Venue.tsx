"use client";

import { useEffect, useRef, useState, type ReactElement } from "react";
import { directionsUrl, readableAddress } from "@/lib/cardFormat";
import { cardCopy } from "@/lib/cardLanguage";
import type { StoryPhoto } from "@/lib/cardStoryPhotos";
import { LAKE } from "@/templates/lakeside-blush/art";
import styles from "@/templates/lakeside-blush/blush.module.css";
import { blushCopy, scriptLeading, type BlushFonts } from "@/templates/lakeside-blush/shared";
import { SectionHead } from "@/templates/lakeside-blush/Sprig";
import { useEnter } from "@/templates/lakeside-blush/useEnter";
import type { CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";

const COPIED_MS = 2200;

/** Onto the clipboard, by the old way where an app's browser has not the new one. Says whether it got there. */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard !== undefined && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* Fall through to the old way. */
  }

  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    return copied;
  } catch {
    return false;
  }
}

/**
 * Where it is: the venue's name and address, "Get directions" (directionsUrl:
 * the host's own Maps link first, then the words) and "Copy address".
 */
export default function LakesideBlushVenue({
  draft,
  language,
  fonts,
  own = null,
}: {
  draft: EventDraft;
  language: CardLanguage;
  fonts: BlushFonts;
  /** The card's own picture of the place, in place of the drawn lake. */
  own?: StoryPhoto | null;
}): ReactElement | null {
  const { ref, entered } = useEnter<HTMLElement>();
  const [copied, setCopied] = useState<boolean>(false);
  const timer = useRef<number | null>(null);
  const name = draft.venueName.trim();
  const address = readableAddress(draft.venueAddress).trim();

  useEffect(
    () => () => {
      if (timer.current !== null) {
        window.clearTimeout(timer.current);
      }
    },
    [],
  );

  if (name.length === 0 && address.length === 0) {
    return null;
  }

  const copy = blushCopy(language);
  const shared = cardCopy(language).venue;
  const maps = directionsUrl(draft.venueName, draft.venueAddress, draft.venueMapsLink);

  const onCopy = async (): Promise<void> => {
    if (!(await copyText([name, address].filter((part) => part.length > 0).join(", ")))) {
      return;
    }

    setCopied(true);

    if (timer.current !== null) {
      window.clearTimeout(timer.current);
    }

    timer.current = window.setTimeout(() => setCopied(false), COPIED_MS);
  };

  return (
    <section ref={ref} className={`${styles.section} ${styles.reveal} ${entered ? styles.revealIn : ""}`}>
      <SectionHead fonts={fonts} leading={scriptLeading(language)}>
        {copy.venue}
      </SectionHead>

      <div className={styles.lakeArch}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={own?.src ?? LAKE}
          alt={own?.alt ?? ""}
          width={1080}
          height={680}
          loading="lazy"
          decoding="async"
          draggable={false}
          className={styles.lakePicture}
          style={own !== null ? { objectPosition: own.position } : undefined}
        />
      </div>

      {name.length > 0 ? (
        <h3 className={styles.venueName} style={fonts.heading}>
          {name}
        </h3>
      ) : null}
      {address.length > 0 ? (
        <p className={styles.venueAddress} style={fonts.italic}>
          {address}
        </p>
      ) : null}

      <div className={styles.venueButtons} style={fonts.label}>
        {maps !== null ? (
          <a href={maps} target="_blank" rel="noopener noreferrer" className={`${styles.button} ${styles.buttonFilled}`}>
            {shared.getDirections}
          </a>
        ) : null}
        <button type="button" onClick={() => void onCopy()} className={styles.button}>
          <span aria-live="polite">{copied ? shared.addressCopied : shared.copyAddress}</span>
        </button>
      </div>
    </section>
  );
}
