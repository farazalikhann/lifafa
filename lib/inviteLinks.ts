import { eventInstant } from "@/lib/cardFormat";
import { cardCopy } from "@/lib/cardLanguage";
import type { CardConfig, CardLanguage } from "@/types/card";
import type { StoredEvent } from "@/types/database";
import type {
  DraftWords,
  EventDraft,
  SubEvent,
  Translations,
} from "@/types/event";

/**
 * Invite links per function (0023_invite_links.sql).
 *
 * WHY. Many families invite different people to different functions: the
 * Barat for family only, the Walima for everyone. A card can have up to
 * MAX_INVITE_LINKS extra links, each with a label only the host reads and the
 * functions it shows, at /i/<its code>. The card's own link is untouched and
 * shows every function, exactly as it always has.
 *
 * HOW A GUEST ON AN EXTRA LINK SEES ONLY ITS FUNCTIONS: the stored card is cut
 * down on the server, by eventForLink below, before anything is rendered or
 * sent. Every part of the guest's page reads the same draft (the date banner,
 * the countdown, the venues and maps, the list of functions, add to calendar,
 * the PDF, the pass), so a draft that holds only the link's functions is a page
 * that shows only them, and a hidden function is not in the HTML or in any data
 * the browser receives. Nothing on the guest's side needed to learn about links.
 *
 * Off for every invitation until an admin turns it on for that one in
 * /admin/events, and pure: no database, no React.
 */

/** Extra links per invitation; the database holds the same line (invite_links_guard). */
export const MAX_INVITE_LINKS = 3;

/** A link's label, in characters as a person counts them; the column's own check. */
export const INVITE_LINK_LABEL_MAX = 40;

/**
 * The id of the card's main event among its functions, as timelineEntries in
 * lib/cardSections.ts names it. Every other function has the editor's "sub-N".
 */
export const MAIN_FUNCTION_ID = "primary";

/** One extra link, as the host's dashboard reads it. */
export interface InviteLink {
  id: string;
  code: string;
  label: string;
  /** The functions it shows, as stored: may name one the host has since removed. */
  functionIds: readonly string[];
  createdAt: string;
}

/** One function of the card, for the host's checkboxes and the link's summary. */
export interface CardFunction {
  id: string;
  label: string;
  date: string;
  time: string;
}

/** Earliest first; a function without a usable date after the rest, in the order added. */
function byDate<T extends { date: string; time: string }>(rows: readonly T[]): T[] {
  return rows
    .map((row, index) => ({
      row,
      index,
      at: eventInstant(row.date, row.time)?.getTime() ?? null,
    }))
    .sort((a, b) => {
      if (a.at === null || b.at === null) {
        return a.at === b.at ? a.index - b.index : a.at === null ? 1 : -1;
      }

      return a.at - b.at || a.index - b.index;
    })
    .map((entry) => entry.row);
}

/**
 * Every function of the card, earliest first, the main event included.
 *
 * The order the card's own list of functions uses (timelineEntries), with one
 * difference: the main event is here even before it has a date, since the card
 * still shows its venue and the host may want it on a link.
 */
export function cardFunctions(
  draft: EventDraft,
  language: CardLanguage,
): readonly CardFunction[] {
  const title = draft.eventTitle.trim();
  const main: CardFunction = {
    id: MAIN_FUNCTION_ID,
    label: title.length > 0 ? title : cardCopy(language).timeline.primaryFallback,
    date: draft.eventDate,
    time: draft.eventTime,
  };

  return byDate([
    main,
    ...draft.subEvents.map((entry) => ({
      id: entry.id,
      label: entry.label.trim(),
      date: entry.date,
      time: entry.time,
    })),
  ]);
}

/** The functions a link shows that are still on the card, in the card's order. */
export function linkFunctions(
  draft: EventDraft,
  language: CardLanguage,
  functionIds: readonly string[],
): readonly CardFunction[] {
  const wanted = new Set(functionIds);

  return cardFunctions(draft, language).filter((entry) => wanted.has(entry.id));
}

/**
 * The main event's words in each language, replaced by those of the function
 * standing in for it. Everything else the host translated (the names, the
 * parents, the message) is the card's, and stays. Its note's words go with
 * eventNote: see noteTranslations.
 */
function promotedTranslations(
  draft: EventDraft,
  anchor: SubEvent,
): Translations<DraftWords> | undefined {
  const languages = new Set([
    ...Object.keys(draft.translations ?? {}),
    ...Object.keys(anchor.translations ?? {}),
  ]) as Set<CardLanguage>;
  const out: Translations<DraftWords> = {};

  for (const language of languages) {
    const {
      eventTitle: _mainTitle,
      venueName: _mainVenue,
      venueAddress: _mainAddress,
      ...rest
    } = draft.translations?.[language] ?? {};
    const words = anchor.translations?.[language] ?? {};
    const next: DraftWords = {
      ...rest,
      ...(words.label === undefined ? {} : { eventTitle: words.label }),
      ...(words.venueName === undefined ? {} : { venueName: words.venueName }),
      ...(words.venueAddress === undefined ? {} : { venueAddress: words.venueAddress }),
    };

    if (Object.keys(next).length > 0) {
      out[language] = next;
    }
  }

  return Object.keys(out).length > 0 ? out : undefined;
}

/** A function's note in each other language it was written in, or undefined for none. */
function noteTranslations(anchor: SubEvent): Translations<string> | undefined {
  const out: Translations<string> = {};

  for (const [language, words] of Object.entries(anchor.translations ?? {})) {
    if (words?.note !== undefined && words.note.trim().length > 0) {
      out[language as CardLanguage] = words.note;
    }
  }

  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * The draft as a guest on an extra link reads it: only the link's functions.
 *
 * With the main event among them, the card is the card with the other
 * functions taken out of its list.
 *
 * Without it, the link's earliest function takes the main event's place: its
 * name, day, time, venue and map become the card's own, so the date banner,
 * the countdown and the venue section all speak of it, and the main event's
 * words (in every language) and its map are gone. Its one-line note goes
 * with it as the card's eventNote (the main event has no note of its own), in
 * every language it was written in. The rest follow in the list of functions.
 *
 * Null when none of the link's functions is on the card any more: such a link
 * opens nothing, rather than a card with no function on it.
 */
export function draftForLink(
  draft: EventDraft,
  functionIds: readonly string[],
): EventDraft | null {
  const wanted = new Set(functionIds);
  const subEvents = draft.subEvents.filter((entry) => wanted.has(entry.id));
  /* The editor's record of its one translate; nothing on a card reads it. */
  const { autoTranslation: _editorOnly, ...card } = draft;

  if (wanted.has(MAIN_FUNCTION_ID)) {
    return { ...card, subEvents };
  }

  const [anchor] = byDate(subEvents);

  if (anchor === undefined) {
    return null;
  }

  const {
    venueMapsLink: _mainMap,
    translations: _mainWords,
    ...rest
  } = card;
  const translations = promotedTranslations(draft, anchor);
  const noteWords = noteTranslations(anchor);

  return {
    ...rest,
    eventTitle: anchor.label,
    eventDate: anchor.date,
    eventTime: anchor.time,
    venueName: anchor.venueName,
    venueAddress: anchor.venueAddress,
    ...(anchor.mapsLink === undefined ? {} : { venueMapsLink: anchor.mapsLink }),
    ...(anchor.note === undefined ? {} : { eventNote: anchor.note }),
    ...(noteWords === undefined ? {} : { eventNoteTranslations: noteWords }),
    ...(translations === undefined ? {} : { translations }),
    subEvents: subEvents.filter((entry) => entry.id !== anchor.id),
  };
}

/**
 * The stored card as an extra link's guest receives it, or null when none of
 * its functions is left. See draftForLink.
 *
 * Its invite code is the link's own: the reply, add to calendar, the PDF and
 * the share image all go through it, and the card's own link, which shows
 * every function, never reaches this guest. Without the main event the
 * weather goes too: it is the weather at the main event's venue on its day,
 * and the coordinates would say where that venue is.
 */
export function eventForLink(
  event: StoredEvent,
  functionIds: readonly string[],
  linkCode: string,
): StoredEvent | null {
  const draft = draftForLink(event.draft, functionIds);

  if (draft === null) {
    return null;
  }

  const withMain = functionIds.includes(MAIN_FUNCTION_ID);

  return {
    ...event,
    inviteCode: linkCode,
    draft,
    config: configForLink(event.config, functionIds, linkCode),
    ...(withMain ? {} : { showWeather: false, coordinates: null }),
  };
}

/**
 * The card's config as a link reads it. Without the main event, another
 * function has taken its place (draftForLink) under its own name, so the name
 * Lifafa set for the main event (CardConfig.firstFunctionName) goes with it.
 * A link with a song of its own (CardConfig.linkMusic) plays that one.
 */
export function configForLink(
  config: CardConfig,
  functionIds: readonly string[],
  linkCode: string,
): CardConfig {
  const { linkMusic, ...own } = config;
  const song = linkMusic?.[linkCode];
  const heard = song === undefined ? own : { ...own, musicUrl: song };

  if (heard.firstFunctionName === undefined || functionIds.includes(MAIN_FUNCTION_ID)) {
    return heard;
  }

  const { firstFunctionName: _mainName, ...rest } = heard;

  return rest;
}

/** Characters as a person counts them, as the column's char_length does. */
function characters(text: string): number {
  return [...text].length;
}

export type LinkInput =
  | { ok: true; label: string; functionIds: readonly string[] }
  | { ok: false; field: "label" | "functions"; error: string };

/**
 * A link as the host sent it, checked: a label of 1 to 40 characters and at
 * least one of the card's functions, each once, in the card's order. What a
 * form posts and what an action receives are both whatever crossed the wire.
 */
export function checkLinkInput(
  label: unknown,
  functionIds: unknown,
  draft: EventDraft,
): LinkInput {
  const name = typeof label === "string" ? label.trim() : "";

  if (name.length === 0) {
    return { ok: false, field: "label", error: "Give the link a name, for example Family." };
  }

  if (characters(name) > INVITE_LINK_LABEL_MAX) {
    return {
      ok: false,
      field: "label",
      error: `Keep the name to ${INVITE_LINK_LABEL_MAX} characters.`,
    };
  }

  const chosen = new Set(
    Array.isArray(functionIds)
      ? functionIds.filter((id): id is string => typeof id === "string")
      : [],
  );
  /* The language only names an untitled main event, which the ids do not depend on. */
  const ids = cardFunctions(draft, "en")
    .map((entry) => entry.id)
    .filter((id) => chosen.has(id));

  if (ids.length === 0 || ids.length !== chosen.size) {
    return {
      ok: false,
      field: "functions",
      error:
        ids.length === 0
          ? "Choose at least one function."
          : "One of those functions is no longer on the card. Reload the page and choose again.",
    };
  }

  return { ok: true, label: name, functionIds: ids };
}
