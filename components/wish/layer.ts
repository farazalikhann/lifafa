"use client";

import { createContext } from "react";

/**
 * The wish player's own element, for what a scene draws over the whole player
 * rather than inside itself (the polaroid): a scene moves as it comes in, and a
 * layer inside it would move with it.
 */
export const WishLayerContext = createContext<HTMLElement | null>(null);
