import { sendEmail } from "@/lib/email/alerts";
import { canonicalSiteOrigin } from "@/lib/siteUrl";
import { createAdminClient } from "@/lib/supabase/admin";
import { wishReactionLabel, type WishReactionKey } from "@/lib/wish/replies";

/**
 * The email a maker gets when their birthday wish is answered: "{to} replied
 * to your birthday lifafa", the reaction and the message, and their wish's
 * page. Professional English, plain text, no emojis.
 *
 * At most one per wish every 10 minutes: claim_wish_reply_email (0028) says
 * yes to one reply in that time and marks it, under a lock on the wish, so
 * replies arriving together cannot all be told yes. An email that then fails
 * gives the claim back, so the next reply can try.
 *
 * Server only (the service key), called from after() once the birthday person
 * has their answer. Never throws.
 */
export async function emailMakerAboutReply(reply: {
  replyId: string;
  wishId: string;
  hostId: string;
  /** The birthday person's name, as the wish has it. */
  to: string;
  reaction: WishReactionKey | null;
  message: string | null;
}): Promise<void> {
  const label = `wish ${reply.wishId}, reply ${reply.replyId}`;

  try {
    const admin = createAdminClient();
    const { data: claimed, error: claimError } = await admin.rpc("claim_wish_reply_email", { p_reply_id: reply.replyId });

    if (claimError !== null) {
      console.error(`[wish-reply] could not claim the email (${label}):`, claimError);
      return;
    }

    if (claimed !== true) {
      return;
    }

    const { data: user, error: userError } = await admin.auth.admin.getUserById(reply.hostId);
    const address = user?.user?.email ?? null;

    if (userError !== null || address === null) {
      console.error(`[wish-reply] no email address for the maker (${label}):`, userError);
      await giveBack(admin, reply.replyId);
      return;
    }

    /* One line, never a header's worth: the name is the maker's own words. */
    const name = reply.to.replace(/\s+/g, " ").trim().slice(0, 80) || "The birthday person";
    const lines = [
      "Hello,",
      "",
      `${name} replied to the birthday lifafa you made for them.`,
      "",
      ...(reply.reaction !== null ? [`Reaction: ${wishReactionLabel(reply.reaction)}`] : []),
      ...(reply.message !== null ? [`Message: ${reply.message}`] : []),
      "",
      "See every reply on your wish's page:",
      `${canonicalSiteOrigin()}/wishes/${reply.wishId}`,
      "",
      "We send at most one email every 10 minutes for each wish. Every reply is listed on the page above.",
      "",
      "Lifafa",
    ];

    const sent = await sendEmail(
      { to: address, subject: `${name} replied to your birthday lifafa`, text: lines.join("\n"), fromName: "Lifafa" },
      `[wish-reply] ${label}`,
    );

    if (!sent) {
      await giveBack(admin, reply.replyId);
    }
  } catch (cause: unknown) {
    console.error(`[wish-reply] the email threw (${label}):`, cause);
  }
}

/** The claim undone, so the next reply within 10 minutes may email instead. */
async function giveBack(admin: ReturnType<typeof createAdminClient>, replyId: string): Promise<void> {
  const { error } = await admin.from("wish_replies").update({ emailed_at: null }).eq("id", replyId);

  if (error !== null) {
    console.error(`[wish-reply] could not give the email claim back (reply ${replyId}):`, error);
  }
}
