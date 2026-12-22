import type { CSSProperties, ReactElement } from "react";
import { HEART_PATH } from "@/components/wish/scenes/types";
import styles from "@/components/wish/editor/editor.module.css";
import { WISH_MUSIC, WISH_THEMES, type WishMusicId, type WishThemeId } from "@/lib/wish/wish";

/**
 * The small phone beside the editor: the wish's first screen, still, in the
 * chosen look (the bow and arrow of scenes/OpeningScene.tsx, at rest), with
 * the birthday person's name and the music named under it.
 */
export default function MiniPreview({
  to,
  theme,
  music,
}: {
  to: string;
  theme: WishThemeId;
  music: WishMusicId;
}): ReactElement {
  const t = WISH_THEMES[theme];

  return (
    <div className={styles.phone} role="img" aria-label="Small preview" lang="hi-Latn">
      <div
        className={styles.scr}
        style={{ "--pb": t.pb, "--pb2": t.pb2, "--pi": t.pi, "--pa": t.pa, "--ps": t.ps } as CSSProperties}
        data-clarity-mask="true"
      >
        <p className={styles.k}>{to.trim() || "Unka naam"}, tumhare liye</p>
        <h3>Ek teer, seedha dil pe</h3>
        <svg viewBox="0 0 300 460" aria-hidden="true">
          <circle cx="150" cy="76" r="62" fill="none" stroke={t.ps} strokeOpacity=".22" strokeWidth="2" />
          <circle cx="150" cy="76" r="42" fill="none" stroke={t.ps} strokeOpacity=".35" strokeWidth="2" />
          <path d={HEART_PATH} fill={t.pa} />
          <path d="M56 380Q150 270 244 380" fill="none" stroke={t.pa} strokeWidth="10.5" strokeLinecap="round" />
          <path
            d="M56 380Q150 270 244 380"
            fill="none"
            stroke="#fff"
            strokeOpacity=".35"
            strokeWidth="2.8"
            strokeLinecap="round"
            transform="translate(0 -3)"
          />
          <path d="M56 380L150 380L244 380" fill="none" stroke="#fff" strokeWidth="1.9" />
          <rect x="148" y="150" width="4" height="228" rx="2" fill={t.ps} />
          <path d="M150 132L140 156H160Z" fill="#fff" />
          <path d="M150 344L137 364V380L150 367L163 380V364Z" fill={t.pa} />
        </svg>
        <p className={styles.m}>Music: {WISH_MUSIC[music].name}</p>
      </div>
    </div>
  );
}
