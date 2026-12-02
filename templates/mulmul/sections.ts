import { calendarPageText, resolveCoverNames } from "@/lib/cardFormat";
import { hasCustomContent, hasTimeline } from "@/lib/cardSections";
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
  as the dress box.
*/
const DRESS_HEADING =
  /\b(dress|attire|what\s+to\s+wear)\b|पहनावा|परिधान|वेशभूषा|ड्रेस/i;

/**
 * The host's own section that is the dress code, where there is one: the
 * first of their sections whose heading is about what to wear and which has
 * something under it. Null for every other card, and then there is no box.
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
 * Whether a built-in section has anything to put on this card.
 *
 * Asked by the card before it draws a section, so a section with nothing to
 * say leaves no box behind and no garland over an empty space; each section
 * asks the same of itself too.
 *
 * The countdown has no section of its own here: "N days to go" is under the
 * date, once the banner is unrolled (DateBanner.tsx), where the host has left
 * the countdown on.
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
      return hasTimeline(draft);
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
