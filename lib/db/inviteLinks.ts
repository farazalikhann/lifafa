"use server";

import { revalidatePath } from "next/cache";
import { generateInviteCode } from "@/lib/inviteCode";
import {
  MAX_INVITE_LINKS,
  checkLinkInput,
  type InviteLink,
} from "@/lib/inviteLinks";
import { panelLink, type SavedPanelLink } from "@/lib/inviteLinkView";
import { dbFailure, dbSuccess, type DbResult } from "@/lib/db/result";
import { serverSiteOrigin } from "@/lib/serverSiteOrigin";
import { createClient } from "@/lib/supabase/server";
import { toStoredEvent, type InviteLinkRow, type StoredEvent } from "@/types/database";

/**
 * The host's extra invite links (0023; lib/inviteLinks.ts).
 *
 * Every read and write here goes through the host's own session, so RLS is
 * what decides whose links these are: invite_links_select_host and the rest
 * let a host reach the links of their own invitations and nothing else, and a
 * link is added or changed only while the admin's switch is on for it.
 *
 * Every export of this file is an endpoint a browser can call with any
 * arguments it likes, so each one checks what it was given.
 */

/** What the dashboard needs: whether the switch is on, and the links. */
export interface InviteLinksState {
  enabled: boolean;
  links: InviteLink[];
}

/**
 * An add or an edit: the link as saved, as the panel shows it (so the panel
 * need not wait for the page to be drawn again, which this Next.js version
 * sometimes never shows), or why not and which field to point at.
 */
export type InviteLinkResult =
  | { ok: true; link: SavedPanelLink }
  | { ok: false; field?: "label" | "functions"; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Postgres's "no such column" and PostgREST's "no such table": 0023 has not run. */
const NOT_MIGRATED = new Set(["42703", "42P01", "PGRST204", "PGRST205"]);

const TRY_AGAIN = "Could not save the link, please try again.";

function toInviteLink(row: InviteLinkRow): InviteLink {
  return {
    id: row.id,
    code: row.code,
    label: row.label,
    functionIds: row.sub_event_ids,
    createdAt: row.created_at,
  };
}

/**
 * Whether the switch is on for one of the caller's invitations, and its links,
 * oldest first. Off, with no links, for an invitation that is not theirs,
 * before 0023 has run, and for a read that fails: the dashboard then looks
 * exactly as it does without the feature.
 */
export async function getInviteLinks(
  eventId: string,
): Promise<DbResult<InviteLinksState>> {
  const off: InviteLinksState = { enabled: false, links: [] };

  if (typeof eventId !== "string" || !UUID.test(eventId)) {
    return dbSuccess(off);
  }

  const supabase = await createClient();
  const { data: event, error } = await supabase
    .from("events")
    .select("invite_links_enabled")
    .eq("id", eventId)
    .maybeSingle();

  if (error !== null) {
    if (!NOT_MIGRATED.has(error.code)) {
      console.error("[db] getInviteLinks/event:", error);
    }
    return dbSuccess(off);
  }

  if (event?.invite_links_enabled !== true) {
    return dbSuccess(off);
  }

  const { data: rows, error: linksError } = await supabase
    .from("invite_links")
    .select("*")
    .eq("event_id", eventId)
    .order("created_at", { ascending: true });

  if (linksError !== null) {
    return dbFailure(
      "getInviteLinks/links",
      linksError,
      "Could not load your invite links, please refresh the page.",
    );
  }

  return dbSuccess({ enabled: true, links: (rows ?? []).map(toInviteLink) });
}

/**
 * One of the caller's invitations with the switch on, for an add or an edit:
 * the invitation, or the sentence that says why not.
 */
async function editableEvent(
  supabase: Awaited<ReturnType<typeof createClient>>,
  eventId: string,
): Promise<{ ok: true; event: StoredEvent } | { ok: false; error: string }> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user === null) {
    return { ok: false, error: "You need to be signed in to change your links." };
  }

  const { data, error } = await supabase
    .from("events")
    .select("*")
    .eq("id", eventId)
    .eq("host_id", user.id)
    .maybeSingle();

  if (error !== null) {
    console.error("[db] inviteLinks/event:", error);
    return { ok: false, error: TRY_AGAIN };
  }

  if (data === null) {
    return { ok: false, error: "This invitation could not be found." };
  }

  if (data.invite_links_enabled !== true) {
    return { ok: false, error: "Invite links are not turned on for this invitation." };
  }

  return { ok: true, event: toStoredEvent(data) };
}

/** A refusal from the database, in the host's words. */
function refusal(error: { code?: string; message?: string }): string {
  return error.code === "PT403" && /link_limit/.test(error.message ?? "")
    ? `A card can have up to ${MAX_INVITE_LINKS} extra links.`
    : TRY_AGAIN;
}

/** Adds an extra link: a name, the functions it shows, and a new code. */
export async function createInviteLink(
  eventId: unknown,
  label: unknown,
  functionIds: unknown,
): Promise<InviteLinkResult> {
  if (typeof eventId !== "string" || !UUID.test(eventId)) {
    return { ok: false, error: "This invitation could not be found." };
  }

  const supabase = await createClient();
  const event = await editableEvent(supabase, eventId);

  if (!event.ok) {
    return event;
  }

  const input = checkLinkInput(label, functionIds, event.event.draft);

  if (!input.ok) {
    return input;
  }

  const { count, error: countError } = await supabase
    .from("invite_links")
    .select("id", { count: "exact", head: true })
    .eq("event_id", eventId);

  if (countError !== null) {
    console.error("[db] createInviteLink/count:", countError);
    return { ok: false, error: TRY_AGAIN };
  }

  if ((count ?? 0) >= MAX_INVITE_LINKS) {
    return { ok: false, error: `A card can have up to ${MAX_INVITE_LINKS} extra links.` };
  }

  /* A fresh code until one is free: a clash is about one in a billion, and three tries is plenty. */
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { data, error } = await supabase
      .from("invite_links")
      .insert({
        event_id: eventId,
        code: generateInviteCode(),
        label: input.label,
        sub_event_ids: [...input.functionIds],
      })
      .select("*")
      .single();

    if (error === null) {
      revalidatePath(`/dashboard/${eventId}`);
      return { ok: true, link: panelLink(event.event, toInviteLink(data), await serverSiteOrigin()) };
    }

    if (error.code !== "23505") {
      console.error("[db] createInviteLink:", error);
      return { ok: false, error: refusal(error) };
    }
  }

  return { ok: false, error: TRY_AGAIN };
}

/** Renames an extra link or changes its functions. Its code, and so its address, stay. */
export async function updateInviteLink(
  linkId: unknown,
  label: unknown,
  functionIds: unknown,
): Promise<InviteLinkResult> {
  if (typeof linkId !== "string" || !UUID.test(linkId)) {
    return { ok: false, error: "This link could not be found." };
  }

  const supabase = await createClient();
  const { data: link, error: readError } = await supabase
    .from("invite_links")
    .select("event_id")
    .eq("id", linkId)
    .maybeSingle();

  if (readError !== null) {
    console.error("[db] updateInviteLink/read:", readError);
    return { ok: false, error: TRY_AGAIN };
  }

  if (link === null) {
    return { ok: false, error: "This link could not be found. It may have been deleted." };
  }

  const event = await editableEvent(supabase, link.event_id);

  if (!event.ok) {
    return event;
  }

  const input = checkLinkInput(label, functionIds, event.event.draft);

  if (!input.ok) {
    return input;
  }

  const { data, error } = await supabase
    .from("invite_links")
    .update({ label: input.label, sub_event_ids: [...input.functionIds] })
    .eq("id", linkId)
    .select("*")
    .maybeSingle();

  if (error !== null || data === null) {
    console.error("[db] updateInviteLink:", error ?? `link ${linkId} not updatable`);
    return { ok: false, error: TRY_AGAIN };
  }

  revalidatePath(`/dashboard/${link.event_id}`);
  return { ok: true, link: panelLink(event.event, toInviteLink(data), await serverSiteOrigin()) };
}

/**
 * Deletes an extra link. Its address stops opening the card at once; the
 * replies sent through it stay in the guest list (guests.invite_link_id is not
 * a foreign key, see 0023). Allowed with the switch off too: a host can always
 * take a link back.
 */
export async function deleteInviteLink(
  linkId: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (typeof linkId !== "string" || !UUID.test(linkId)) {
    return { ok: false, error: "This link could not be found." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invite_links")
    .delete()
    .eq("id", linkId)
    .select("event_id");

  if (error !== null) {
    console.error("[db] deleteInviteLink:", error);
    return { ok: false, error: "Could not delete the link, please try again." };
  }

  const eventId = data?.[0]?.event_id;

  if (eventId === undefined) {
    return { ok: false, error: "This link could not be found. It may have been deleted." };
  }

  revalidatePath(`/dashboard/${eventId}`);
  return { ok: true };
}
