import type { CardConfig } from "@/types/card";
import type { EventDraft } from "@/types/event";

/**
 * The draft with its first function's own name where the event's title is.
 *
 * The event's title is also what the main event is called among the functions,
 * in its calendar entry and in the WhatsApp text. A card Lifafa gave a name of
 * its own for that function (CardConfig.firstFunctionName, Monisha Ivory only)
 * hands those three this draft, and everything else, the page's title and the
 * link's preview above all, the card's own.
 *
 * Every other card gets back the very draft it passed in.
 */
export function withFirstFunctionName(
  draft: EventDraft,
  config: Pick<CardConfig, "templateId" | "firstFunctionName">,
): EventDraft {
  const name =
    config.templateId === "monisha-ivory" && typeof config.firstFunctionName === "string"
      ? config.firstFunctionName.trim()
      : "";

  return name.length === 0 ? draft : { ...draft, eventTitle: name };
}
