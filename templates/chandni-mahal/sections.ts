import { calendarPageText, directionsUrl, resolveCoverNames } from "@/lib/cardFormat";
import { hasCustomContent, timelineEntries, type TimelineEntry } from "@/lib/cardSections";
import type { CardConfig, CardLanguage, CardSectionId } from "@/types/card";
import type { CardBlock, CustomSection } from "@/types/customSection";
import type { EventDraft } from "@/types/event";

/** The two families' lines, where the host wrote them: the parents of each side. */
export function familyLines(draft: EventDraft): string[] {
  return [draft.partyOneParents, draft.partyTwoParents]
    .map((line) => line?.trim() ?? "")
    .filter((line) => line.length > 0);
}

/*
  A heading that says the section is about what to wear, in English or Hindi.
  There is no dress code field on an event; a host who wants one writes a
  section of their own under such a heading, and this card draws that section
  as the dress code panel (Mulmul's rule).
*/
const DRESS_HEADING = /\b(dress|attire|what\s+to\s+wear)\b|पहनावा|परिधान|वेशभूषा|ड्रेस/i;

/**
 * The host's own section that is the dress code, where there is one: the
 * first of their sections whose heading is about what to wear and which has
 * something under it. Null for every other card, and then there is no panel.
 */
export function dressCodeOf(blocks: readonly CardBlock[]): CustomSection | null {
  for (const block of blocks) {
    if (
      block.kind === "custom" &&
      hasCustomContent(block.section) &&
      block.section.body.trim().length > 0 &&
      DRESS_HEADING.test(block.section.heading)
    ) {
      return block.section;
    }
  }

  return null;
}

/**
 * The functions the arches show: every function, earliest first (the card's
 * own `timelineEntries`, the main event among them). A card, or an extra
 * invite link, that shows one function has that one, as a single arch; a
 * main event with no date is not a function the arches can place, as on
 * every other card's list.
 */
export function archEntries(draft: EventDraft, language: CardLanguage): readonly TimelineEntry[] {
  return timelineEntries(draft, language);
}

/** A function's one-line note, trimmed: the main event's is the card's own. Empty for none. */
export function noteOf(entry: TimelineEntry, draft: EventDraft): string {
  return ((entry.id === "primary" ? draft.eventNote : entry.note) ?? "").trim();
}

/** The same words, whatever their case or the spaces round them. */
function sameWords(a: string | undefined, b: string | undefined): boolean {
  return (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();
}

/**
 * Directions to a function's own venue, or null: Shahi Darwaza's rule.
 *
 * The main event's venue has its button in the venue section, so its arch
 * has none; nor does a function held where the main event is (the same name
 * and address, and no pin of its own that differs). Any other function with
 * a venue, an address or a pin gets one, to where the card's directions go
 * (directionsUrl: its own Maps link or pin first, then the words).
 */
export function ownVenueMaps(entry: TimelineEntry, draft: EventDraft): string | null {
  if (entry.id === "primary") {
    return null;
  }

  const ownPin = (entry.mapsLink ?? "").trim().length > 0 && !sameWords(entry.mapsLink, draft.venueMapsLink);
  const elsewhere =
    !sameWords(entry.venueName, draft.venueName) || !sameWords(entry.venueAddress, draft.venueAddress);

  return ownPin || elsewhere ? directionsUrl(entry.venueName, entry.venueAddress, entry.mapsLink) : null;
}

/**
 * Whether a built-in section has anything to put on this card.
 *
 * Asked by the card before it draws a section, so a section with nothing to
 * say leaves no box behind and no hairline over an empty space; each section
 * asks the same of itself too.
 *
 * The countdown has no section of its own here: "N days to go" is under the
 * date lantern, where the host has left the countdown on.
 *
 * The functions are here for one function too: a single arch.
 */
export function hasSection(
  id: CardSectionId,
  draft: EventDraft,
  config: CardConfig,
  language: CardLanguage,
): boolean {
  switch (id) {
    case "message":
      return draft.message.trim().length > 0;
    case "family":
      return familyLines(draft).length > 0;
    case "details":
      return calendarPageText(draft.eventDate, draft.eventTime, language) !== null;
    case "timeline":
      return archEntries(draft, language).length > 0;
    case "venue":
      return draft.venueName.trim().length > 0 || draft.venueAddress.trim().length > 0;
    case "countdown":
      return false;
    default:
      return true;
  }
}

/** The couple's names, where the card names anyone: for the note's signature and the closing. */
export function namedCouple(
  draft: EventDraft,
  config: CardConfig,
  language: CardLanguage,
): ReturnType<typeof resolveCoverNames> | null {
  const names = resolveCoverNames(draft, config.occasionId, language);
  return names.kind === "line" && names.isPlaceholder ? null : names;
}
