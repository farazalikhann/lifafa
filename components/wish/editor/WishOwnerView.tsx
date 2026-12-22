"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactElement } from "react";
import Logo from "@/components/Logo";
import WishPlayer from "@/components/wish/WishPlayer";
import MiniPreview from "@/components/wish/editor/MiniPreview";
import WishPayBox, { WISH_PAID_FLAG } from "@/components/wish/editor/WishPayBox";
import WishShareBox from "@/components/wish/editor/WishShareBox";
import styles from "@/components/wish/editor/editor.module.css";
import { clarityEvent } from "@/lib/clarity";
import { WISH_UNDER_REVIEW_MESSAGE } from "@/lib/paymentReview";
import type { WishReplyItem } from "@/lib/wish/replies";
import { WISH_MUSIC, WISH_THEMES, wishReasons, type WishData } from "@/lib/wish/wish";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "14 Feb 2027" from YYYY-MM-DD, without the device's time zone moving the day. */
function birthday(date: string | null): string {
  const match = date === null ? null : /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);

  return match === null ? "No date" : `${Number(match[3])} ${MONTHS[Number(match[2]) - 1]} ${match[1]}`;
}

/**
 * A paid wish's answers: each reaction and message from the finale of its
 * /w/<code>, newest first, with its time in India time (the page writes it
 * out). The maker is emailed too (lib/wish/replyEmail.ts); this is the full list.
 */
function Replies({ to, replies, more }: { to: string; replies: WishReplyItem[] | null; more: boolean }): ReactElement {
  return (
    <section className={styles.card} aria-labelledby="wish-replies-title">
      <h2 className={styles.stepTitle} id="wish-replies-title">
        Replies
      </h2>
      {replies === null ? (
        <p className={styles.note}>Replies could not be loaded just now. Please refresh the page.</p>
      ) : replies.length === 0 ? (
        <p className={styles.note} lang="hi-Latn">
          Abhi koi jawab nahi aaya. {to || "Wo"} end mein reaction dabayenge ya kuch likhenge to yahan dikhega, aur tumhe
          email bhi aayega.
        </p>
      ) : (
        <>
          <ol className={styles.replies} data-clarity-mask="true">
            {replies.map((reply) => (
              <li key={reply.id} className={styles.replyItem}>
                {reply.reaction !== null ? (
                  <span className={styles.replyReaction} lang="hi-Latn">
                    {reply.reaction}
                  </span>
                ) : null}
                {reply.message !== null ? <p className={styles.replyMessage}>{reply.message}</p> : null}
                <time className={styles.replyTime} dateTime={reply.at}>
                  {reply.when}
                </time>
              </li>
            ))}
          </ol>
          {more ? <p className={styles.note}>Showing the {replies.length} newest replies.</p> : null}
        </>
      )}
    </section>
  );
}

/**
 * /wishes/<id>: the maker's page for one saved wish. The first screen in the
 * small phone, the whole wish at "Preview", "Edit" back to the editor, and
 * the birthday person's link: locked, with "Pay Rs 149 and share"
 * (WishPayBox) until it is paid, then the share box (WishShareBox). A payment
 * held for review shows that it arrived, and no pay button. Once paid, the
 * birthday person's replies are listed under it (Replies). English, with
 * the helper notes in Hinglish (lang="hi-Latn").
 */
export default function WishOwnerView({
  id,
  wish,
  link,
  paid,
  underReview,
  pricePaise,
  justSaved,
  replies,
  moreReplies,
}: {
  id: string;
  /** The wish, its photos at signed addresses. */
  wish: WishData;
  /** The birthday person's /w/<code>, in full. */
  link: string;
  paid: boolean;
  /** Unpaid, with a payment held for review (lib/paymentReview.ts): never asked to pay again. */
  underReview: boolean;
  /** WISH_PRICE_PAISE, for the pay button's label. */
  pricePaise: number;
  /** Arrived straight from the editor's save (?saved=1). */
  justSaved: boolean;
  /** Paid: the birthday person's replies, newest first (0028); null when they could not be read. */
  replies: WishReplyItem[] | null;
  /** There are older replies than these. */
  moreReplies: boolean;
}): ReactElement {
  const [preview, setPreview] = useState(false);
  /* Paid from this tab a moment ago (WishPayBox's flag): said once, and counted once as wish_paid. */
  const [justPaid, setJustPaid] = useState(false);

  useEffect(() => {
    if (!paid) {
      return;
    }

    try {
      const key = `${WISH_PAID_FLAG}${id}`;

      if (window.sessionStorage.getItem(key) !== null) {
        window.sessionStorage.removeItem(key);
        setJustPaid(true);
        clarityEvent("wish_paid");
      }
    } catch {
      /* No storage: nothing to say, nothing counted. */
    }
  }, [id, paid]);
  const openedFrom = useRef<HTMLElement | null>(null);
  const to = wish.to.trim();

  /* "Saved!" once: a reload of the page does not say it again. */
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
    <div className={styles.page}>
      <div inert={preview} aria-hidden={preview ? true : undefined}>
        <header className={styles.top}>
          <nav className={styles.topNav} aria-label="Lifafa">
            <Link href="/" className={styles.logo} aria-label="Lifafa home">
              <Logo />
            </Link>
          </nav>
          <h1 data-clarity-mask="true">Birthday wish for {to || "them"}</h1>
          <p lang="hi-Latn">{paid ? "Tumhara lifafa tayyar hai." : "Dekho, badlo, aur payment ke baad share karo."}</p>
        </header>

        <main className={styles.wrap}>
          <div className={styles.stack}>
            <section className={styles.card} aria-label="Your birthday wish">
              {justSaved ? (
                <p className={styles.saved} role="status">
                  Saved! This wish is in your account.
                </p>
              ) : null}

              {justPaid ? (
                <p className={styles.saved} role="status">
                  Payment done! Now send them this link.
                </p>
              ) : null}

              <h2 className={styles.stepTitle}>Your private link</h2>
              {paid ? (
                <>
                  <WishShareBox link={link} />
                  <p className={styles.note} lang="hi-Latn">Ye link sirf unke liye hai. Edit karoge to bhi link yahi rahega.</p>
                </>
              ) : (
                <>
                  <div className={styles.link}>
                    <code data-clarity-mask="true">{link}</code>
                    <span className={styles.lock}>Shareable after payment</span>
                  </div>
                  {underReview ? (
                    <p className={styles.saved} role="status">
                      {WISH_UNDER_REVIEW_MESSAGE}
                    </p>
                  ) : (
                    <>
                      <p className={styles.note} lang="hi-Latn">
                        Ye link abhi sirf tum khol sakte ho. Payment ke baad ise WhatsApp pe bhej paoge.
                      </p>
                      <WishPayBox wishId={id} pricePaise={pricePaise} />
                    </>
                  )}
                </>
              )}

              <ul className={styles.facts} data-clarity-mask="true">
                <li>
                  <b>For:</b> {to || "No name"}
                  {wish.age !== null ? `, turning ${wish.age}` : ""}
                </li>
                <li>
                  <b>From:</b> {wish.from.trim() || "No name"}
                </li>
                <li>
                  <b>Birthday:</b> {birthday(wish.date)}
                </li>
                <li>
                  <b>Look and music:</b> {WISH_THEMES[wish.theme].name}, {WISH_MUSIC[wish.music].name}
                </li>
                <li>
                  <b>Photos:</b> {wish.photos.length}, <b>reasons:</b> {wishReasons(wish).length}
                </li>
              </ul>

              <div className={styles.actions}>
                <button type="button" className={`${styles.btn} ${styles.grow}`} onClick={openPreview}>
                  Preview
                </button>
                <Link href={`/wishes/create?edit=${id}`} prefetch={false} className={`${styles.btn} ${styles.alt} ${styles.grow}`}>
                  Edit
                </Link>
              </div>
              {/* A full page load, not a client move: the birthday person's page never has Clarity on it. */}
              <p className={styles.note} lang="hi-Latn">
                <a href={link.replace(/^https?:\/\/[^/]+/, "")}>Link khol ke dekho</a>, jaise unhe dikhega.
              </p>
            </section>

            {paid ? <Replies to={to} replies={replies} more={moreReplies} /> : null}
          </div>

          <aside className={styles.side} aria-label="Preview">
            <MiniPreview to={wish.to} theme={wish.theme} music={wish.music} />
            <button type="button" className={styles.btn} onClick={openPreview}>
              See the full preview
            </button>
          </aside>
        </main>
      </div>

      {preview ? (
        <div data-clarity-mask="true">
          <WishPlayer wish={wish} onClose={closePreview} reply={{ kind: "preview" }} />
        </div>
      ) : null}
    </div>
  );
}
