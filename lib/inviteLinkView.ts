import { formatWhen } from "@/lib/cardFormat";
import {
  cardFunctions,
  configForLink,
  draftForLink,
  linkFunctions,
  type InviteLink,
} from "@/lib/inviteLinks";
import { buildShareMessage, whatsappShareUrl } from "@/lib/shareMessage";
import { inviteUrl } from "@/lib/siteUrl";
import type { StoredEvent } from "@/types/database";

/**
 * The Invite links panel's rows, worked out on the server: by the dashboard
 * for the links it reads, and by the actions in lib/db/inviteLinks.ts for the
 * link they have just added or changed, so the panel can show it from the
 * action's answer without waiting for the page to be drawn again.
 */

/** One of the card's functions, as the host picks them for a link. */
export interface PanelFunction {
  id: string;
  label: string;
  /** "Saturday, 16 January 2027", or null without a date. */
  when: string | null;
}

/** One extra link as the panel shows it. */
export interface PanelLink {
  id: string;
  label: string;
  url: string;
  functionIds: readonly string[];
  /** The names of the functions it shows that are still on the card. */
  functionNames: readonly string[];
  /** Replies sent through it. */
  replies: number;
  /** WhatsApp with this link's own message, or null when it shows nothing. */
  whatsappHref: string | null;
}

/** A link's row without its count of replies, which only the page reads. */
export type SavedPanelLink = Omit<PanelLink, "replies">;

type CardOf = Pick<StoredEvent, "draft" | "config">;

/** Every function on the card, in the order the panel's checkboxes list them. */
export function panelFunctions(event: CardOf): PanelFunction[] {
  return cardFunctions(event.draft, event.config.language).map((entry) => ({
    id: entry.id,
    label: entry.label,
    when: formatWhen(entry.date, "", "en"),
  }));
}

/** One extra link's row: its address, its functions' names and its own WhatsApp message. */
export function panelLink(event: CardOf, link: InviteLink, origin: string): SavedPanelLink {
  const { draft, config } = event;
  const language = config.language;
  const url = inviteUrl(link.code, origin);
  const shown = draftForLink(draft, link.functionIds);

  return {
    id: link.id,
    label: link.label,
    url,
    functionIds: link.functionIds,
    functionNames: linkFunctions(draft, language, link.functionIds).map((entry) => entry.label),
    whatsappHref:
      shown === null ? null : whatsappShareUrl(buildShareMessage(shown, configForLink(config, link.functionIds, link.code), url, language)),
  };
}
