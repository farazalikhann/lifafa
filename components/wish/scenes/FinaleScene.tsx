"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent, type ReactElement } from "react";
import type { SceneProps } from "@/components/wish/scenes/types";
import styles from "@/components/wish/wish.module.css";
import { WISH_REACTIONS, WISH_REPLY_MAX, type WishReactionKey, type WishReplyMode } from "@/lib/wish/replies";
import { sendWishReply } from "@/lib/wish/replyActions";

const NOT_SAVED = "Could not send. Check your internet and try again.";

/**
 * Scene 6: happy birthday (the player adds the confetti), and a way to answer: a reaction or
 * a few words back. What happens to the answer is the page's choice (reply, lib/wish/replies.ts):
 * on a paid /w/<code> it is saved and its maker told, with "Sent!" once it is; the demo
 * and the maker's previews only say what would happen.
 */
export default function FinaleScene({
  wish,
  onReplay,
  createHref,
  reply,
}: SceneProps & {
  /** "Watch again": the wish again from the start. */
  onReplay: () => void;
  /** "Make your own": where a visitor makes their own; null leaves it out. */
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
        return `This is a demo. On a real wish, your reply reaches ${from || "the person who made it"}.`;
      case "own":
        return "This is your own wish, so the reply was not saved.";
      default:
        return "This is only a preview, so the reply was not sent.";
    }
  };

  /** Sends one answer on a paid wish. True once it is saved. */
  const send = async (picked: WishReactionKey | null, message: string | null): Promise<boolean> => {
    if (reply.kind !== "send" || busy.current) {
      return false;
    }

    busy.current = true;
    setSending(true);
    setStatus("Sending...");

    try {
      const result = await sendWishReply(reply.code, picked, message);

      setStatus(result.ok ? (from ? `Sent! ${from} will see it` : "Sent! They will see it") : result.error);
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
      <p className={styles.kick}>{wish.age !== null ? `${wish.age} ${wish.age === 1 ? "year" : "years"} of you` : "Today is your day"}</p>
      <h1>Happy Birthday{wish.to.trim() ? `, ${wish.to.trim()}` : " to you"}</h1>
      <p className={styles.from}>{from || "Someone special"} made this lifafa just for you</p>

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
          placeholder={`Write back to ${from || "them"}`}
          aria-label="Your reply"
          onChange={(event) => setWords(event.target.value)}
        />
        <button type="submit" disabled={sending}>
          Send
        </button>
      </form>

      <p className={styles.sent} aria-live="polite">
        {status}
      </p>

      <div className={styles.row}>
        <button type="button" onClick={onReplay}>
          Watch again
        </button>
        {createHref !== null ? (
          <Link href={createHref} prefetch={false}>
            Make your own
          </Link>
        ) : null}
      </div>
    </div>
  );
}
