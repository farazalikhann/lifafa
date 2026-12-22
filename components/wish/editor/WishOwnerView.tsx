"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactElement } from "react";
import Logo from "@/components/Logo";
import WishPlayer from "@/components/wish/WishPlayer";
import MiniPreview from "@/components/wish/editor/MiniPreview";
import styles from "@/components/wish/editor/editor.module.css";
import { WISH_MUSIC, WISH_THEMES, wishReasons, type WishData } from "@/lib/wish/wish";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "14 Feb 2027" from YYYY-MM-DD, without the device's time zone moving the day. */
function birthday(date: string | null): string {
  const match = date === null ? null : /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);

  return match === null ? "Date nahi di" : `${Number(match[3])} ${MONTHS[Number(match[2]) - 1]} ${match[1]}`;
}

/**
 * /wishes/<id>: the maker's page for one saved wish. The first screen in the
 * small phone, the whole wish at "Preview dekho", "Edit" back to the editor,
 * and the birthday person's link, shown but locked until payment (step 52).
 */
export default function WishOwnerView({
  id,
  wish,
  link,
  paid,
  justSaved,
}: {
  id: string;
  /** The wish, its photos at signed addresses. */
  wish: WishData;
  /** The birthday person's /w/<code>, in full. */
  link: string;
  paid: boolean;
  /** Arrived straight from the editor's save (?saved=1). */
  justSaved: boolean;
}): ReactElement {
  const [preview, setPreview] = useState(false);
  const openedFrom = useRef<HTMLElement | null>(null);
  const to = wish.to.trim();

  /* "Save ho gaya" once: a reload of the page does not say it again. */
  useEffect(() => {
    if (justSaved) {
      try {
        window.history.replaceState(window.history.state, "", window.location.pathname);
      } catch {
        /* The address keeps ?saved=1; nothing else changes. */
      }
    }
  }, [justSaved]);

  useEffect(() => {
    if (!preview) {
      return;
    }

    const before = document.documentElement.style.overflow;

    document.documentElement.style.overflow = "hidden";

    return () => {
      document.documentElement.style.overflow = before;
    };
  }, [preview]);

  const openPreview = (): void => {
    openedFrom.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setPreview(true);
  };

  const closePreview = useCallback(() => {
    setPreview(false);
    window.setTimeout(() => openedFrom.current?.focus({ preventScroll: true }), 0);
  }, []);

  return (
    <div className={styles.page} lang="hi-Latn">
      <div inert={preview} aria-hidden={preview ? true : undefined}>
        <header className={styles.top}>
          <nav className={styles.topNav} aria-label="Lifafa">
            <Link href="/" className={styles.logo} aria-label="Lifafa home">
              <Logo />
            </Link>
          </nav>
          <h1 data-clarity-mask="true">{to || "Unke"} ke liye birthday wish</h1>
          <p>{paid ? "Tumhara lifafa tayyar hai." : "Dekho, badlo, aur payment ke baad share karo."}</p>
        </header>

        <main className={styles.wrap}>
          <section className={styles.card} aria-label="Tumhari birthday wish">
            {justSaved ? (
              <p className={styles.saved} role="status">
                Save ho gaya! Ye wish tumhare account mein hai.
              </p>
            ) : null}

            <h2 className={styles.stepTitle}>Tumhara private link</h2>
            <div className={styles.link}>
              <code data-clarity-mask="true">{link}</code>
              {paid ? null : <span className={styles.lock}>Payment ke baad share hoga</span>}
            </div>
            <p className={styles.note}>
              {paid
                ? "Ye link sirf unke liye hai. Ise WhatsApp pe bhejo."
                : "Ye link abhi sirf tum khol sakte ho. Payment ke baad ise WhatsApp pe bhej paoge."}
            </p>

            <ul className={styles.facts} data-clarity-mask="true">
              <li>
                <b>Kiske liye:</b> {to || "Naam nahi"}
                {wish.age !== null ? `, ${wish.age} saal` : ""}
              </li>
              <li>
                <b>Kisne bheja:</b> {wish.from.trim() || "Naam nahi"}
              </li>
              <li>
                <b>Birthday:</b> {birthday(wish.date)}
              </li>
              <li>
                <b>Look aur music:</b> {WISH_THEMES[wish.theme].name}, {WISH_MUSIC[wish.music].name}
              </li>
              <li>
                <b>Photos:</b> {wish.photos.length}, <b>wajah:</b> {wishReasons(wish).length}
              </li>
            </ul>

            <div className={styles.actions}>
              <button type="button" className={`${styles.btn} ${styles.grow}`} onClick={openPreview}>
                Preview dekho
              </button>
              <Link href={`/wishes/create?edit=${id}`} prefetch={false} className={`${styles.btn} ${styles.alt} ${styles.grow}`}>
                Edit
              </Link>
            </div>
            {/* A full page load, not a client move: the birthday person's page never has Clarity on it. */}
            <p className={styles.note}>
              <a href={link.replace(/^https?:\/\/[^/]+/, "")}>Link khol ke dekho</a>, jaise unhe dikhega.
            </p>
          </section>

          <aside className={styles.side} aria-label="Preview">
            <MiniPreview to={wish.to} theme={wish.theme} music={wish.music} />
            <button type="button" className={styles.btn} onClick={openPreview}>
              Pura preview dekho
            </button>
          </aside>
        </main>
      </div>

      {preview ? (
        <div data-clarity-mask="true">
          <WishPlayer wish={wish} onClose={closePreview} replyNote="Ye sirf preview hai, jawab kahin nahi gaya." />
        </div>
      ) : null}
    </div>
  );
}
