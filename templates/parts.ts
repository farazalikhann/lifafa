import dynamic from "next/dynamic";
import { getTemplate } from "@/templates/registry";
import type { TemplateParts } from "@/templates/types";

/**
 * What draws each template: the card, and the premium templates' own cover,
 * reply frame and closing note.
 *
 * APART FROM THE REGISTRY ON PURPOSE. Every one of these is loaded with
 * next/dynamic, and Next lists a dynamic component that renders on the server
 * among the page's own scripts wherever the module that names it is part of
 * the page. When they were fields of the configs, every page that read the
 * registry for a name or a price (the gallery first of all) downloaded all
 * four premium cards and the Classic one on a phone, before the host had
 * chosen anything. Only what draws a card imports this file: TemplateCard,
 * the guest's page and the full-screen preview. The editor reaches it only
 * through previews it loads when it draws them.
 *
 * Every template not named below is drawn by the Classic card: Classic itself
 * and every template made from a preset.
 */

const ClassicCard = dynamic(() => import("@/templates/classic/Card"));

const PARTS: Readonly<Record<string, TemplateParts>> = {
  "emerald-shahi": {
    Card: dynamic(() => import("@/templates/emerald-shahi/Card")),
    CoverVisual: dynamic(() => import("@/templates/emerald-shahi/Cover")),
    RsvpFrame: dynamic(() => import("@/templates/emerald-shahi/RsvpFrame")),
    Closing: dynamic(() => import("@/templates/emerald-shahi/Closing")),
  },
  "gulab-mahal": {
    Card: dynamic(() => import("@/templates/gulab-mahal/Card")),
    CoverVisual: dynamic(() => import("@/templates/gulab-mahal/Cover")),
    RsvpFrame: dynamic(() => import("@/templates/gulab-mahal/RsvpFrame")),
    Closing: dynamic(() => import("@/templates/gulab-mahal/Closing")),
  },
  "dak-ghar": {
    Card: dynamic(() => import("@/templates/dak-ghar/Card")),
    CoverVisual: dynamic(() => import("@/templates/dak-ghar/Cover")),
    RsvpFrame: dynamic(() => import("@/templates/dak-ghar/RsvpFrame")),
    Closing: dynamic(() => import("@/templates/dak-ghar/Closing")),
  },
  "sheesh-mahal": {
    Card: dynamic(() => import("@/templates/sheesh-mahal/Card")),
    CoverVisual: dynamic(() => import("@/templates/sheesh-mahal/Cover")),
    RsvpFrame: dynamic(() => import("@/templates/sheesh-mahal/RsvpFrame")),
    Closing: dynamic(() => import("@/templates/sheesh-mahal/Closing")),
  },
  "shahi-darwaza": {
    Card: dynamic(() => import("@/templates/shahi-darwaza/Card")),
    CoverVisual: dynamic(() => import("@/templates/shahi-darwaza/Cover")),
    RsvpFrame: dynamic(() => import("@/templates/shahi-darwaza/RsvpFrame")),
    Closing: dynamic(() => import("@/templates/shahi-darwaza/Closing")),
  },
  mulmul: {
    Card: dynamic(() => import("@/templates/mulmul/Card")),
    CoverVisual: dynamic(() => import("@/templates/mulmul/Cover")),
    RsvpFrame: dynamic(() => import("@/templates/mulmul/RsvpFrame")),
    Closing: dynamic(() => import("@/templates/mulmul/Closing")),
  },
  "chandni-mahal": {
    Card: dynamic(() => import("@/templates/chandni-mahal/Card")),
    CoverVisual: dynamic(() => import("@/templates/chandni-mahal/Cover")),
    RsvpFrame: dynamic(() => import("@/templates/chandni-mahal/RsvpFrame")),
    Closing: dynamic(() => import("@/templates/chandni-mahal/Closing")),
  },
  "monisha-ivory": {
    Card: dynamic(() => import("@/templates/monisha-ivory/Card")),
    CoverVisual: dynamic(() => import("@/templates/monisha-ivory/Cover")),
    RsvpFrame: dynamic(() => import("@/templates/monisha-ivory/RsvpFrame")),
    Closing: dynamic(() => import("@/templates/monisha-ivory/Closing")),
  },
  "ivory-ring": {
    Card: dynamic(() => import("@/templates/ivory-ring/Card")),
    CoverVisual: dynamic(() => import("@/templates/ivory-ring/Cover")),
    RsvpFrame: dynamic(() => import("@/templates/ivory-ring/RsvpFrame")),
    Closing: dynamic(() => import("@/templates/ivory-ring/Closing")),
  },
  "lakeside-blush": {
    Card: dynamic(() => import("@/templates/lakeside-blush/Card")),
    CoverVisual: dynamic(() => import("@/templates/lakeside-blush/Cover")),
    RsvpFrame: dynamic(() => import("@/templates/lakeside-blush/RsvpFrame")),
    Closing: dynamic(() => import("@/templates/lakeside-blush/Closing")),
  },
};

const CLASSIC_PARTS: TemplateParts = { Card: ClassicCard };

/* One set for every design of the AI Collection: which design is in the card's config. */
const AI_PARTS: TemplateParts = {
  Card: dynamic(() => import("@/templates/ai/Card")),
  CoverVisual: dynamic(() => import("@/templates/ai/Cover")),
  RsvpFrame: dynamic(() => import("@/templates/ai/RsvpFrame")),
  Closing: dynamic(() => import("@/templates/ai/Closing")),
};

/**
 * What draws the template a card is saved with. `unknown`, like getTemplate,
 * and resolved through it, so a card with no id or one this build does not
 * know is drawn as Classic, exactly as its config says.
 */
export function templateParts(templateId: unknown): TemplateParts {
  const template = getTemplate(templateId);

  return template.collection === "ai" ? AI_PARTS : (PARTS[template.id] ?? CLASSIC_PARTS);
}

/*
  The same files, fetched ahead of time. Written out again rather than shared
  with PARTS above, because next/dynamic only finds a part's module (to list
  it for the server's render) when its import() is written inside the
  dynamic() call itself.
*/
const PRELOADS: Readonly<Record<string, () => Promise<unknown>[]>> = {
  "emerald-shahi": () => [
    import("@/templates/emerald-shahi/Card"),
    import("@/templates/emerald-shahi/Cover"),
    import("@/templates/emerald-shahi/RsvpFrame"),
    import("@/templates/emerald-shahi/Closing"),
  ],
  "gulab-mahal": () => [
    import("@/templates/gulab-mahal/Card"),
    import("@/templates/gulab-mahal/Cover"),
    import("@/templates/gulab-mahal/RsvpFrame"),
    import("@/templates/gulab-mahal/Closing"),
  ],
  "dak-ghar": () => [
    import("@/templates/dak-ghar/Card"),
    import("@/templates/dak-ghar/Cover"),
    import("@/templates/dak-ghar/RsvpFrame"),
    import("@/templates/dak-ghar/Closing"),
  ],
  "sheesh-mahal": () => [
    import("@/templates/sheesh-mahal/Card"),
    import("@/templates/sheesh-mahal/Cover"),
    import("@/templates/sheesh-mahal/RsvpFrame"),
    import("@/templates/sheesh-mahal/Closing"),
  ],
  "shahi-darwaza": () => [
    import("@/templates/shahi-darwaza/Card"),
    import("@/templates/shahi-darwaza/Cover"),
    import("@/templates/shahi-darwaza/RsvpFrame"),
    import("@/templates/shahi-darwaza/Closing"),
  ],
  mulmul: () => [
    import("@/templates/mulmul/Card"),
    import("@/templates/mulmul/Cover"),
    import("@/templates/mulmul/RsvpFrame"),
    import("@/templates/mulmul/Closing"),
  ],
  "chandni-mahal": () => [
    import("@/templates/chandni-mahal/Card"),
    import("@/templates/chandni-mahal/Cover"),
    import("@/templates/chandni-mahal/RsvpFrame"),
    import("@/templates/chandni-mahal/Closing"),
  ],
  "monisha-ivory": () => [
    import("@/templates/monisha-ivory/Card"),
    import("@/templates/monisha-ivory/Cover"),
    import("@/templates/monisha-ivory/RsvpFrame"),
    import("@/templates/monisha-ivory/Closing"),
  ],
  "ivory-ring": () => [
    import("@/templates/ivory-ring/Card"),
    import("@/templates/ivory-ring/Cover"),
    import("@/templates/ivory-ring/RsvpFrame"),
    import("@/templates/ivory-ring/Closing"),
  ],
  "lakeside-blush": () => [
    import("@/templates/lakeside-blush/Card"),
    import("@/templates/lakeside-blush/Cover"),
    import("@/templates/lakeside-blush/RsvpFrame"),
    import("@/templates/lakeside-blush/Closing"),
  ],
};

/**
 * Fetches what draws a template before it is drawn, so the full-screen
 * preview on /create opens on that template with the connection gone too.
 * A fetch that fails is left to be tried again when the part is drawn.
 */
export function preloadTemplateParts(templateId: unknown): void {
  const template = getTemplate(templateId);
  const load =
    template.collection === "ai"
      ? () => [
          import("@/templates/ai/Card"),
          import("@/templates/ai/Cover"),
          import("@/templates/ai/RsvpFrame"),
          import("@/templates/ai/Closing"),
        ]
      : (PRELOADS[template.id] ?? (() => [import("@/templates/classic/Card")]));

  for (const part of load()) {
    part.catch(() => undefined);
  }
}
