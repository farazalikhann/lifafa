"use client";

import { useEffect, useRef, useState, type ReactElement } from "react";
import styles from "@/components/wish/editor/editor.module.css";
import { clarityEvent, claritySet } from "@/lib/clarity";

/** The message the birthday person receives, with the link at its end. No emoji. */
export function wishShareText(link: string): string {
  return `A lifafa is waiting for you. Open it: ${link}`;
}

/**
 * The share box on a paid wish's page: its link, "Copy link", and "Send on
 * WhatsApp" with the message ready. Clarity's wish_share_click on either, the
 * session's wish_share_via tag saying which.
 */
export default function WishShareBox({ link }: { link: string }): ReactElement {
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const codeRef = useRef<HTMLElement>(null);
  const reset = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(reset.current), []);

  const shared = (via: "copy" | "whatsapp"): void => {
    claritySet("wish_share_via", via);
    clarityEvent("wish_share_click");
  };

  /* The link selected on the page, for a browser that will not copy: the maker can copy it by hand. */
  const selectLink = (): void => {
    const node = codeRef.current;
    const selection = window.getSelection();

    if (node !== null && selection !== null) {
      const range = document.createRange();
      range.selectNodeContents(node);
      selection.removeAllRanges();
      selection.addRange(range);
    }
  };

  const copy = async (): Promise<void> => {
    shared("copy");
    window.clearTimeout(reset.current);

    try {
      await navigator.clipboard.writeText(link);
      setCopied("yes");
    } catch {
      selectLink();
      setCopied("no");
    }

    reset.current = window.setTimeout(() => setCopied(null), 4000);
  };

  return (
    <div className={styles.share}>
      <div className={styles.link}>
        <code ref={codeRef} data-clarity-mask="true">
          {link}
        </code>
      </div>
      <div className={styles.shareRow}>
        <a
          className={`${styles.btn} ${styles.wa}`}
          href={`https://wa.me/?text=${encodeURIComponent(wishShareText(link))}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => shared("whatsapp")}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path
              fill="currentColor"
              d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.8-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.4-.3Z"
            />
          </svg>
          Send on WhatsApp
        </a>
        <button type="button" className={`${styles.btn} ${styles.alt}`} onClick={() => void copy()}>
          {copied === "yes" ? "Copied" : "Copy link"}
        </button>
      </div>
      <p className={styles.status} role="status">
        {copied === "yes"
          ? "Link copied. Now paste it in a chat."
          : copied === "no"
            ? "Could not copy. The link is selected: copy it from there."
            : ""}
      </p>
    </div>
  );
}
