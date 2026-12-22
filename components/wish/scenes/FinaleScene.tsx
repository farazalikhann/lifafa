"use client";

import Link from "next/link";
import { useState, type FormEvent, type ReactElement } from "react";
import type { SceneProps } from "@/components/wish/scenes/types";
import styles from "@/components/wish/wish.module.css";

const REACTIONS = ["Dil khush ho gaya", "Rula diya yaar", "Best gift ever"];

/**
 * Scene 6: happy birthday (the player adds the confetti), and a way to answer: a reaction or
 * a few words back. Nothing is saved or sent yet; the page only says what
 * would happen (replyNote).
 */
export default function FinaleScene({
  wish,
  onReplay,
  createHref,
  replyNote,
}: SceneProps & {
  /** "Phir se dekho": the wish again from the start. */
  onReplay: () => void;
  /** "Apna lifafa banao": where a visitor makes their own; null leaves it out. */
  createHref: string | null;
  /** Said once a reaction or reply is chosen; the demo's own words when not given. */
  replyNote?: string;
}): ReactElement {
  const [reaction, setReaction] = useState<number | null>(null);
  const [reply, setReply] = useState("");
  const [sent, setSent] = useState(false);
  const from = wish.from.trim();

  const send = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();

    if (reply.trim().length > 0) {
      setSent(true);
    }
  };

  return (
    <div className={`${styles.scene} ${styles.finale}`}>
      <p className={styles.kick}>{wish.age !== null ? `${wish.age} saal mubarak` : "Aaj tumhara din hai"}</p>
      <h1>Happy Birthday, {wish.to.trim() || "Tum"}</h1>
      <p className={styles.from}>Ye lifafa {from || "Koi apna"} ne sirf tumhare liye banaya</p>

      <div className={styles.reactions} role="group" aria-label="Reaction">
        {REACTIONS.map((label, index) => (
          <button
            key={label}
            type="button"
            aria-pressed={reaction === index}
            onClick={() => {
              setReaction(index);
              setSent(true);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      <form className={styles.reply} onSubmit={send}>
        <input
          value={reply}
          maxLength={200}
          placeholder={`${from || "Koi apna"} ko jawab likho`}
          aria-label="Jawab"
          onChange={(event) => setReply(event.target.value)}
        />
        <button type="submit">Bhejo</button>
      </form>

      <p className={styles.sent} aria-live="polite">
        {sent ? (replyNote ?? `Asli site par ye jawab ${from || "unhe"} ko WhatsApp pe milega. Abhi demo hai.`) : ""}
      </p>

      <div className={styles.row}>
        <button type="button" onClick={onReplay}>
          Phir se dekho
        </button>
        {createHref !== null ? (
          <Link href={createHref} prefetch={false}>
            Apna lifafa banao
          </Link>
        ) : null}
      </div>
    </div>
  );
}
