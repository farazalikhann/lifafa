"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent, type ReactElement } from "react";
import type { SceneProps } from "@/components/wish/scenes/types";
import styles from "@/components/wish/wish.module.css";
import { WISH_REACTIONS, WISH_REPLY_MAX, type WishReactionKey, type WishReplyMode } from "@/lib/wish/replies";
import { sendWishReply } from "@/lib/wish/replyActions";

const NOT_SAVED = "Abhi bhej nahi paye. Internet check karke dobara try karo.";

/**
 * Scene 6: happy birthday (the player adds the confetti), and a way to answer: a reaction or
 * a few words back. What happens to the answer is the page's choice (reply, lib/wish/replies.ts):
 * on a paid /w/<code> it is saved and its maker told, with "Bhej diya!" once it is; the demo
 * and the maker's previews only say what would happen.
 */
export default function FinaleScene({
  wish,
  onReplay,
  createHref,
  reply,
}: SceneProps & {
  /** "Phir se dekho": the wish again from the start. */
  onReplay: () => void;
  /** "Apna lifafa banao": where a visitor makes their own; null leaves it out. */
  createHref: string | null;
  reply: WishReplyMode;
}): ReactElement {
  const [reaction, setReaction] = useState<WishReactionKey | null>(null);
  const [words, setWords] = useState("");
  /* What the line under the reply box says; empty until there is an answer. */
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);
  /* A second tap while one is on its way is not a second reply. */
  const busy = useRef(false);
  /* The reaction last saved, put back when a new one fails. */
  const saved = useRef<WishReactionKey | null>(null);
  const from = wish.from.trim();

  /** What the demo and the previews say instead of sending. */
  const note = (): string => {
    switch (reply.kind) {
      case "demo":
        return `Asli lifafe mein ye jawab ${from || "banane wale"} ko milta hai. Abhi demo hai.`;
      case "own":
        return "Ye tumhara apna lifafa hai, isliye jawab save nahi hua.";
      default:
        return "Ye sirf preview hai, jawab kahin nahi gaya.";
    }
  };

  /** Sends one answer on a paid wish. True once it is saved. */
  const send = async (picked: WishReactionKey | null, message: string | null): Promise<boolean> => {
    if (reply.kind !== "send" || busy.current) {
      return false;
    }

    busy.current = true;
    setSending(true);
    setStatus("Bhej rahe hain...");

    try {
      const result = await sendWishReply(reply.code, picked, message);

      setStatus(result.ok ? (from ? `Bhej diya! ${from} ko mil jayega` : "Bhej diya! Unhe mil jayega") : result.error);
      return result.ok;
    } catch {
      setStatus(NOT_SAVED);
      return false;
    } finally {
      busy.current = false;
      setSending(false);
    }
  };

  const react = (key: WishReactionKey): void => {
    if (reply.kind !== "send") {
      setReaction(key);
      setStatus(note());
      return;
    }

    if (busy.current || key === saved.current) {
      return;
    }

    setReaction(key);
    void send(key, null).then((ok) => {
      if (ok) {
        saved.current = key;
      } else {
        setReaction(saved.current);
      }
    });
  };

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();

    const message = words.trim();

    if (message.length === 0) {
      return;
    }

    if (reply.kind !== "send") {
      setStatus(note());
      return;
    }

    void send(null, message).then((ok) => {
      if (ok) {
        setWords("");
      }
    });
  };

  return (
    <div className={`${styles.scene} ${styles.finale}`}>
      <p className={styles.kick}>{wish.age !== null ? `${wish.age} saal mubarak` : "Aaj tumhara din hai"}</p>
      <h1>Happy Birthday, {wish.to.trim() || "Tum"}</h1>
      <p className={styles.from}>Ye lifafa {from || "Koi apna"} ne sirf tumhare liye banaya</p>

      <div className={styles.reactions} role="group" aria-label="Reaction">
        {WISH_REACTIONS.map(({ key, label }) => (
          <button key={key} type="button" aria-pressed={reaction === key} onClick={() => react(key)}>
            {label}
          </button>
        ))}
      </div>

      <form className={styles.reply} onSubmit={submit} aria-busy={sending}>
        <input
          value={words}
          maxLength={WISH_REPLY_MAX}
          placeholder={`${from || "Koi apna"} ko jawab likho`}
          aria-label="Jawab"
          onChange={(event) => setWords(event.target.value)}
        />
        <button type="submit" disabled={sending}>
          Bhejo
        </button>
      </form>

      <p className={styles.sent} aria-live="polite">
        {status}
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
