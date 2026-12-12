import type { CardBlock } from "@/types/customSection";
import type { EventContact, EventDraft } from "@/types/event";

/**
 * The contact numbers on a card: who a guest can ring with a question.
 *
 * Optional, and at most two. The card's contact section reads them through
 * `contactsOf` and draws nothing when it hands back none, which is every card
 * saved before the field existed.
 */

/** How many a card may carry. Two is one for each side of a wedding. */
export const MAX_CONTACTS = 2;

/** Long enough for a label to say who it is; a card is not a phone book. */
export const CONTACT_LABEL_MAX = 40;
/** A full international number with its spaces and its plus. */
export const CONTACT_PHONE_MAX = 20;

/** Fewer digits than this is not a number anybody can ring. */
const MIN_DIGITS = 6;

/**
 * A phone number as a `tel:` link, or null when it is not one.
 *
 * Only its digits and one leading plus are ever put into the link, whatever
 * was typed or reached the stored draft, so nothing a host writes here can
 * become a link to anywhere but a dial pad.
 */
export function telHref(phone: string): string | null {
  const trimmed = phone.trim();
  const digits = trimmed.replace(/\D/g, "");

  if (digits.length < MIN_DIGITS) {
    return null;
  }

  return `tel:${trimmed.startsWith("+") ? "+" : ""}${digits}`;
}

/**
 * A phone number written in a line of the host's own words: an Indian mobile
 * (ten digits from 6 to 9) with or without +91, 91 or 0 in front, or a
 * landline with its 0 and STD code, a space or a hyphen allowed between the
 * digits ("98765 43210", "+91-98765-43210", "0522 2345678").
 *
 * No lookbehind: Safari before 16.4 refuses the whole script that holds one.
 * A match that follows a digit or a plus is part of something longer, and is
 * skipped by phoneNumbersIn instead.
 */
const NUMBER_IN_TEXT =
  /(?:(?:\+91|91|0)[ -]?)?[6-9](?:[ -]?\d){9}(?!\d)|0\d{2,4}[ -]?\d{6,8}(?!\d)/g;

/** Whether a run of digits is a whole number a phone in India can dial. */
function isDialable(digits: string): boolean {
  return (
    (digits.length === 10 && /^[6-9]/.test(digits)) ||
    (digits.length === 11 && digits.startsWith("0")) ||
    (digits.length === 12 && digits.startsWith("91"))
  );
}

/**
 * A line of the host's words cut into its text and the phone numbers in it,
 * in order, each number with its tel: link (telHref). A line with no number
 * comes back whole, as one piece with no link.
 */
export function phoneNumbersIn(line: string): { text: string; tel: string | null }[] {
  const pieces: { text: string; tel: string | null }[] = [];
  let from = 0;

  for (const match of line.matchAll(NUMBER_IN_TEXT)) {
    const at = match.index;
    const before = at > 0 ? line[at - 1] : "";
    const number = match[0];
    const tel = telHref(number);

    if (/[\d+]/.test(before) || tel === null || !isDialable(number.replace(/\D/g, ""))) {
      continue;
    }

    if (at > from) {
      pieces.push({ text: line.slice(from, at), tel: null });
    }

    pieces.push({ text: number, tel });
    from = at + number.length;
  }

  if (from < line.length || pieces.length === 0) {
    pieces.push({ text: line.slice(from), tel: null });
  }

  return pieces;
}

/**
 * The contacts a card shows: the ones with a number that can be dialled, in
 * the host's order, trimmed, and never more than MAX_CONTACTS.
 */
export function contactsOf(
  draft: Pick<EventDraft, "contacts">,
): readonly EventContact[] {
  const contacts = Array.isArray(draft.contacts) ? draft.contacts : [];

  return contacts
    .filter(
      (contact) =>
        typeof contact?.phone === "string" && telHref(contact.phone) !== null,
    )
    .slice(0, MAX_CONTACTS)
    .map((contact) => ({
      id: contact.id,
      label: typeof contact.label === "string" ? contact.label.trim() : "",
      phone: contact.phone.trim(),
    }));
}

/** Whether the contact section puts anything on the card. */
export function hasContacts(draft: Pick<EventDraft, "contacts">): boolean {
  return contactsOf(draft).length > 0;
}

/**
 * The running order with the contact section in it, for a card that has
 * contacts and no block for them yet.
 *
 * "contact" is deliberately outside DEFAULT_SECTION_ORDER, so a card with no
 * numbers carries no block for them and nothing lists a section it cannot
 * fill. The block is added here the first time there is something for it to
 * show: before the note, which closes the card, or last where there is none.
 *
 * Only ever adds. A block that is already there is left where the host put it
 * and as they set it, switched off included.
 */
export function withContactBlock(
  blocks: readonly CardBlock[],
  draft: Pick<EventDraft, "contacts">,
): readonly CardBlock[] {
  if (
    !hasContacts(draft) ||
    blocks.some((block) => block.kind === "builtin" && block.id === "contact")
  ) {
    return blocks;
  }

  const note = blocks.findIndex(
    (block) => block.kind === "builtin" && block.id === "message",
  );
  const at = note === -1 ? blocks.length : note;

  return [
    ...blocks.slice(0, at),
    { kind: "builtin", id: "contact", enabled: true },
    ...blocks.slice(at),
  ];
}
