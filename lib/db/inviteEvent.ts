import { cookies } from "next/headers";
import { cache } from "react";
import { ADMIN_PREVIEW_COOKIE_NAME, verifyAdminToken } from "@/lib/admin/session";
import { isEventHost } from "@/lib/db/events";
import { createAdminClient } from "@/lib/supabase/admin";
import { dbFailure, dbSuccess, type DbResult } from "@/lib/db/result";
import { isValidInviteCode } from "@/lib/inviteCode";
import { eventForLink } from "@/lib/inviteLinks";
import { createClient } from "@/lib/supabase/server";
import { toStoredEvent, type StoredEvent } from "@/types/database";

/**
 * The guest-facing read, and the only anonymous path into events.
 *
 * Goes through the event_by_invite_code() function rather than a table select,
 * because anon has no SELECT policy on events at all — see the long note in
 * 0001_initial.sql. The function takes the code as an argument, so holding one
 * code reveals one event and the table cannot be walked.
 *
 * Returns null for an unknown code. That is a not-found, not a failure: most
 * unknown codes are a typo in a pasted link.
 *
 * NOT IN lib/db/events.ts, and that is the point. That file is "use server",
 * so every function it exports is an endpoint a browser can call, and this one
 * hands back any card by its code, paid or not. Here it is an ordinary server
 * function that only the server can reach. Guest-facing callers should not use
 * it directly: getGuestEvent below is the one that applies the payment rule.
 */
export async function readEventByInviteCode(
  code: string,
): Promise<DbResult<StoredEvent | null>> {
  /*
    Rejected before the round trip. Anything outside the code alphabet cannot
    match a real row, so this turns a mangled URL into a not-found without
    troubling the database.
  */
  if (!isValidInviteCode(code)) {
    return dbSuccess(null);
  }

  const supabase = await createClient();

  const { data, error } = await supabase.rpc("event_by_invite_code", {
    p_invite_code: code,
  });

  if (error !== null) {
    return dbFailure(
      "readEventByInviteCode",
      error,
      "Could not open this invitation, please try again.",
    );
  }

  const row = data?.[0];

  if (row === undefined) {
    return dbSuccess(null);
  }

  /*
    The host's WhatsApp wording is theirs, not the card's: it goes no further
    than this server, whatever the card is rendered for.
  */
  const event = toStoredEvent(row);
  /* And a link's own song names that link's code, which is for the host alone too. */
  const { shareMessages: _hostOnly, linkMusic: _otherLinks, ...config } = event.config;

  return dbSuccess({ ...event, config });
}

/**
 * An invitation read by a code that may be one of its extra links.
 *
 * `linkId` is the extra link's id, or null for the card's own code. Through an
 * extra link the event is already cut down to that link's functions and
 * carries the link's code as its own (eventForLink in lib/inviteLinks.ts).
 */
export interface InviteRead {
  event: StoredEvent;
  linkId: string | null;
}

/** PostgREST and Postgres for a function that does not exist: 0023 has not run. */
const NO_SUCH_FUNCTION = new Set(["PGRST202", "42883"]);

/**
 * The card behind an extra link, paid or not, cut down to the link's
 * functions; null for anything else, including every failure.
 *
 * Through the service role, because event_by_link_code() returns the whole
 * stored card and is granted to nobody else: a guest holding the Walima link
 * must not be able to ask PostgREST for the Barat. The hidden functions are
 * taken out here, before anything is rendered. Who may see an unpaid card is
 * decided by the callers, exactly as for the card's own code.
 *
 * Null while the admin's switch is off for the invitation (the function finds
 * no row), before 0023 has run (no function), and without a service key.
 */
async function readLinkEvent(code: string): Promise<InviteRead | null> {
  let admin: ReturnType<typeof createAdminClient>;

  try {
    admin = createAdminClient();
  } catch {
    return null;
  }

  const { data, error } = await admin.rpc("event_by_link_code", { p_code: code });

  if (error !== null) {
    if (!NO_SUCH_FUNCTION.has(error.code)) {
      console.error("[db] readLinkEvent:", error);
    }
    return null;
  }

  const row = data?.[0];

  if (row === undefined) {
    return null;
  }

  const { link_id: linkId, sub_event_ids: functionIds, ...eventRow } = row;
  const stored = toStoredEvent(eventRow);
  /* The host's WhatsApp wording stays theirs, as in readEventByInviteCode. */
  const { shareMessages: _hostOnly, ...config } = stored.config;
  const event = eventForLink({ ...stored, config }, functionIds, code);

  return event === null ? null : { event, linkId };
}

/**
 * The invitation behind a code, the card's own or one of its extra links.
 *
 * The card's own code is read exactly as readEventByInviteCode reads it, and
 * only a code that finds nothing there is tried as a link. A link to an unpaid
 * card comes back too, whoever asks: the callers apply the payment rule.
 */
export async function readInvite(
  code: string,
): Promise<DbResult<InviteRead | null>> {
  const own = await readEventByInviteCode(code);

  if (!own.ok) {
    return own;
  }

  if (own.data !== null) {
    return dbSuccess({ event: own.data, linkId: null });
  }

  return dbSuccess(isValidInviteCode(code) ? await readLinkEvent(code) : null);
}

/**
 * What a visitor to /i/[inviteCode] may see, decided on the server.
 *
 *   active    Paid. The card, for everyone.
 *   preview   Unpaid, and the visitor is the signed-in host: the card with its
 *             watermark and a banner, so they can check it before paying.
 *   inactive  Unpaid, and anyone else. Nothing about the event at all — not
 *             its names, its date, its language — so this carries no event.
 *   missing   No card with this code.
 *   failed    The read itself failed.
 *
 * isEventHost asks the database under the visitor's own session, so RLS
 * decides who the host is. It is asked only for an unpaid card: a paid card,
 * which is every card a guest opens in normal use, costs no extra query.
 */
export type GuestEvent =
  | { kind: "active"; event: StoredEvent }
  | { kind: "preview"; event: StoredEvent }
  /* An unpaid card opened by a signed-in Lifafa admin; see adminPreviewOf. */
  | { kind: "adminPreview"; event: StoredEvent }
  | { kind: "inactive" }
  | { kind: "missing" }
  | { kind: "failed" };

async function resolveGuestEvent(code: string): Promise<GuestEvent> {
  const read = await readEventByInviteCode(code);

  if (!read.ok) {
    return { kind: "failed" };
  }

  if (read.data === null) {
    if (!isValidInviteCode(code)) {
      return { kind: "missing" };
    }

    /*
      From 0012 the database returns an unpaid card only to its host, so no row
      may still mean an unpaid card; this asks, and learns nothing else. Before
      0012 the function does not exist and the error reads as not found, which
      is right: then an unpaid card still comes back as a row, below.

      Beside it, whether the code is one of a card's extra links (0023), asked
      at the same time so the card's own codes wait for nothing new.
    */
    const supabase = await createClient();
    const [{ data: pending }, link] = await Promise.all([
      supabase.rpc("invite_is_pending", { p_invite_code: code }),
      readLinkEvent(code),
    ]);

    if (link !== null) {
      return linkGuestEvent(link.event);
    }

    if (pending !== true) {
      return { kind: "missing" };
    }

    return (await adminPreviewOf(code)) ?? { kind: "inactive" };
  }

  if (read.data.isPaid) {
    return { kind: "active", event: read.data };
  }

  if (await isEventHost(read.data.id)) {
    return { kind: "preview", event: read.data };
  }

  return (await adminPreviewOf(code)) ?? { kind: "inactive" };
}

/**
 * An extra link's card (already cut down to its functions), by the same rule
 * as the card's own link: paid opens for everyone, unpaid for its host as a
 * preview and for a signed-in Lifafa admin, and for nobody else.
 */
async function linkGuestEvent(event: StoredEvent): Promise<GuestEvent> {
  if (event.isPaid) {
    return { kind: "active", event };
  }

  if (await isEventHost(event.id)) {
    return { kind: "preview", event };
  }

  return (await isAdminOnInvite()) ? { kind: "adminPreview", event } : { kind: "inactive" };
}

/** Whether the visitor carries a valid admin token on /i (see ADMIN_PREVIEW_COOKIE_NAME). */
async function isAdminOnInvite(): Promise<boolean> {
  const store = await cookies();
  const session = await verifyAdminToken(store.get(ADMIN_PREVIEW_COOKIE_NAME)?.value);

  return session !== null;
}

/**
 * An unpaid card, for a signed-in Lifafa admin and nobody else: the row read
 * with the service client, since the database hands an unpaid card only to
 * its host. Null for everyone without a valid admin token on /i (see
 * ADMIN_PREVIEW_COOKIE_NAME), which is every guest.
 */
async function adminPreviewOf(code: string): Promise<GuestEvent | null> {
  if (!(await isAdminOnInvite())) {
    return null;
  }

  const { data, error } = await createAdminClient()
    .from("events")
    .select("*")
    .eq("invite_code", code)
    .maybeSingle();

  if (error !== null || data === null) {
    if (error !== null) {
      console.error("[db] adminPreviewOf:", error);
    }
    return null;
  }

  const event = toStoredEvent(data);
  /* The host's WhatsApp wording stays theirs, as in readEventByInviteCode. */
  const { shareMessages: _hostOnly, linkMusic: _otherLinks, ...config } = event.config;

  return { kind: "adminPreview", event: { ...event, config } };
}

/**
 * The guest read, once per request.
 *
 * /i/[inviteCode] asks the same question while rendering one page: the layout
 * and the page for their metadata, and the page for the card. React's `cache`
 * scopes the answer to a single server request, so a second visitor — or the
 * same one refreshing after the host has paid — still gets a fresh read.
 */
export const getGuestEvent = cache(resolveGuestEvent);
