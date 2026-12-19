"use client";

import { useEffect, useRef, useState, type ReactElement } from "react";
import { directionsUrl, readableAddress } from "@/lib/cardFormat";
import { cardCopy } from "@/lib/cardLanguage";
import styles from "@/templates/monisha-ivory/ivory.module.css";
import { SectionHead } from "@/templates/monisha-ivory/Motifs";
import { ivoryCopy, type IvoryFonts } from "@/templates/monisha-ivory/shared";
import { useEnter } from "@/templates/monisha-ivory/useEnter";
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
 * How to reach it: a drawn haveli with a pin at the end of the road, the
 * venue's name and address, "Get directions" (directionsUrl: the host's own
 * Maps link first, then the words) and "Copy address".
 */
export default function MonishaIvoryVenue({
  draft,
  language,
  fonts,
}: {
  draft: EventDraft;
  language: CardLanguage;
  fonts: IvoryFonts;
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

  const copy = ivoryCopy(language);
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
      <SectionHead kicker={copy.location} fonts={fonts}>
        {copy.howToReach}
      </SectionHead>

      <svg viewBox="0 0 340 165" aria-hidden="true" className={styles.venuePicture}>
        <line x1="20" y1="125" x2="320" y2="125" stroke="#8C661D" />
        <path d="M55,134 L285,134 M75,142 L265,142 M100,150 L240,150" stroke="#B69B7D" strokeWidth="0.9" strokeDasharray="6 4" />
        <g stroke="#5D4334" strokeWidth="1.1">
          <rect x="65" y="75" width="210" height="50" fill="#F4ECE1" />
          <rect x="130" y="55" width="80" height="70" fill="#EFE3D3" />
          <path d="M145,55 C145,25 195,25 195,55 Z" fill="#E4C882" />
          <path d="M78,75 C78,52 115,52 115,75 Z" fill="#EAD6B7" />
          <path d="M225,75 C225,52 262,52 262,75 Z" fill="#EAD6B7" />
        </g>
        <path d="M162,125 L162,92 C162,84 178,84 178,92 L178,125 Z" fill="#8E681E" opacity="0.45" />
        <path d="M90,125 L90,98 C90,92 102,92 102,98 L102,125 Z M238,125 L238,98 C238,92 250,92 250,98 L250,125 Z" fill="#8E681E" opacity="0.35" />
        <path d="M40,148 Q115,152 175,112 T265,68" fill="none" stroke="#A81C24" strokeWidth="2" strokeDasharray="4 4" />
        <g transform="translate(265, 42)">
          <path d="M0,-24 C-11,-24 -19,-15 -19,-4 C-19,10 0,26 0,26 C0,26 19,10 19,-4 C19,-15 11,-24 0,-24 Z" fill="#C92630" stroke="#7B1118" strokeWidth="1.2" />
          <circle cx="0" cy="-5" r="6" fill="#FDFBF7" />
        </g>
      </svg>

      {name.length > 0 ? (
        <h3 className={styles.venueName} style={{ ...fonts.heading, fontWeight: 600 }}>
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
