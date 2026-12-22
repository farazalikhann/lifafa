import type { WishData, WishTheme } from "@/lib/wish/wish";

/** What every scene of the wish page is handed by components/wish/WishPlayer.tsx. */
export interface SceneProps {
  wish: WishData;
  theme: WishTheme;
  /** The device asks for less motion: no flights, no bursts, short fades. */
  reduced: boolean;
  /** The tab is hidden: nothing ticks. */
  hidden: boolean;
  /** On to the next scene. */
  next: () => void;
}

/** The heart the arrow flies at, in the bow drawing's units (300 by 460). */
export const HEART_PATH =
  "M150 104C126 88 112 76 112 62C112 51 120 44 130 44C139 44 146 50 150 57C154 50 161 44 170 44C180 44 188 51 188 62C188 76 174 88 150 104Z";
