"use server";

import { after } from "next/server";
import { isValidInviteCode } from "@/lib/inviteCode";
import { createAdminClient } from "@/lib/supabase/admin";
import { emailMakerAboutReply } from "@/lib/wish/replyEmail";
import {
  isWishReactionKey,
  WISH_REPLY_LIMIT,
  WISH_REPLY_MAX,
  WISH_REPLY_WINDOW_MS,
  type WishReactionKey,
  type WishReplyResult,
} from "@/lib/wish/replies";
import { currentMakerId, wishByCode } from "@/lib/wish/server";

/**
 * The birthday person's answer from the finale of a paid /w/<code>: a
 * reaction, a few words, or both (components/wish/scenes/FinaleScene.tsx).
 *
 * The only export, because every export of a "use server" module is a public
 * endpoint. Anyone may call it, so nothing it receives is trusted:
 *
 *   The code is the credential, as it is for the page: no code, no wish.
 *   Only a paid wish takes replies; an unpaid one is "not ready" to anyone
 *   but its maker, and its maker's own taps are never saved.
 *   The reaction must be one of the three; the message is trimmed, kept to
 *   200 characters, and dropped when blank. One of them must be left.
 *   10 saves per wish per hour, counted in the table, so it holds across
 *   every server instance.
 *
 * Written with the service key: wish_replies takes no insert from a browser
 * (migration 0028). The maker's email goes out in after(), once the answer is
 * on its way, and never more than one every 10 minutes for a wish
 * (lib/wish/replyEmail.ts).
 *
 * The words it answers with are the birthday person's, so they are Hinglish
 * like the rest of their page.
 */

const NOT_SAVED = "Abhi bhej nahi paye. Internet check karke dobara try karo.";
const NOT_OPEN = "Ye lifafa abhi jawab nahi le sakta.";
const TOO_MANY = "Bahut saare jawab aa gaye. Thodi der baad bhejo.";
const OWN = "Ye tumhara apna lifafa hai, isliye jawab save nahi hua.";
const EMPTY = "Pehle kuch likho ya ek reaction chuno.";

/** Line breaks and other control characters become spaces: the reply box is one line. */
function readMessage(value: unknown): string | null | undefined {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value !== "string") {
    return undefined;
  }

  const message = value.replace(/[\u0000-\u001f\u007f]/g, " ").trim();

  if (message.length === 0) {
    return null;
  }

  /* Characters as Postgres counts them (0028's check), not UTF-16 halves. */
  return Array.from(message).length <= WISH_REPLY_MAX ? message : undefined;
}

export async function sendWishReply(code: unknown, reaction: unknown, message: unknown): Promise<WishReplyResult> {
  if (typeof code !== "string" || !isValidInviteCode(code)) {
    return { ok: false, error: NOT_OPEN };
  }

  const pickedReaction: WishReactionKey | null =
    reaction === null || reaction === undefined ? null : isWishReactionKey(reaction) ? reaction : null;
  const words = readMessage(message);

  if ((reaction !== null && reaction !== undefined && pickedReaction === null) || words === undefined) {
    return { ok: false, error: NOT_SAVED };
  }

  if (pickedReaction === null && words === null) {
    return { ok: false, error: EMPTY };
  }

  const wish = await wishByCode(code);

  if (wish === null || !wish.isPaid) {
    return { ok: false, error: NOT_OPEN };
  }

  if ((await currentMakerId()) === wish.hostId) {
    return { ok: false, error: OWN };
  }

  let admin: ReturnType<typeof createAdminClient>;

  try {
    admin = createAdminClient();
  } catch (cause: unknown) {
    console.error("[wish-reply] no admin client:", cause);
    return { ok: false, error: NOT_SAVED };
  }

  const since = new Date(Date.now() - WISH_REPLY_WINDOW_MS).toISOString();
  const { count, error: countError } = await admin
    .from("wish_replies")
    .select("id", { count: "exact", head: true })
    .eq("wish_id", wish.id)
    .gte("created_at", since);

  if (countError !== null) {
    console.error(`[wish-reply] could not count recent replies to wish ${wish.id}:`, countError);
    return { ok: false, error: NOT_SAVED };
  }

  if ((count ?? 0) >= WISH_REPLY_LIMIT) {
    return { ok: false, error: TOO_MANY };
  }

  const { data: saved, error: saveError } = await admin
    .from("wish_replies")
    .insert({ wish_id: wish.id, reaction: pickedReaction, message: words })
    .select("id")
    .single();

  if (saveError !== null || saved === null) {
    console.error(`[wish-reply] could not save a reply to wish ${wish.id}:`, saveError);
    return { ok: false, error: NOT_SAVED };
  }

  after(() =>
    emailMakerAboutReply({
      replyId: saved.id,
      wishId: wish.id,
      hostId: wish.hostId,
      to: wish.stored.to,
      reaction: pickedReaction,
      message: words,
    }),
  );

  return { ok: true };
}
