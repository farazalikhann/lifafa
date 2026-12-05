"use client";

import { createContext, useContext, type ReactElement, type ReactNode } from "react";
import { arrangementBefore0022, type GalleryArrangement } from "@/lib/cards/arrange";

/**
 * The gallery's order and tags (lib/cards/arrange.ts), handed down from the
 * server page to the wizard's gallery (TemplateGallery), several components
 * below it. The page works it out on the server (lib/cards/gallery.ts) and
 * the browser never asks for it.
 *
 * Without a provider, the gallery as it was before 0022.
 */
const ArrangementContext = createContext<GalleryArrangement | null>(null);

let before0022: GalleryArrangement | null = null;

export function GalleryArrangementProvider({
  value,
  children,
}: {
  value: GalleryArrangement;
  children: ReactNode;
}): ReactElement {
  return <ArrangementContext.Provider value={value}>{children}</ArrangementContext.Provider>;
}

export function useGalleryArrangement(): GalleryArrangement {
  const value = useContext(ArrangementContext);

  if (value !== null) {
    return value;
  }

  before0022 ??= arrangementBefore0022();
  return before0022;
}
