/**
 * Email, through Resend's HTTP API with fetch, so there is no package to add.
 *
 *   sendOwnerAlert  to the owner, for the few things that cannot wait to be
 *                   noticed on a dashboard: a payment the webhook took and
 *                   would not apply, a help message.
 *   sendEmail       to anyone: a maker told that their birthday wish was
 *                   answered (lib/wish/replyEmail.ts).
 *
 * Three variables, all server only (see .env.example):
 *
 *   RESEND_API_KEY       the key, from resend.com. Unset, nothing is sent.
 *   PAYMENT_ALERT_EMAIL  where an owner alert goes: the owner's address.
 *                        Unset, no alert is sent.
 *   ALERT_EMAIL_FROM     who it is from. Must be an address on a domain
 *                        verified with Resend. Unset, Resend's own test
 *                        sender is used, which delivers only to the address
 *                        the Resend account itself was opened with, so a
 *                        maker's email is refused.
 *
 * NEVER THROWS AND NEVER BLOCKS for long. These are called from the payment
 * webhook and from after(), whose answers must not wait on an email; one that
 * could not be sent is logged and the caller carries on. An owner alert is
 * logged with the whole of what it would have said, so the log line is its
 * record of last resort; a maker's email is logged without its contents,
 * which are kept in the database already.
 */
const RESEND_ENDPOINT = "https://api.resend.com/emails";
const RESEND_TEST_SENDER = "Lifafa alerts <onboarding@resend.dev>";
/* An email that has not gone in this long is not going to; nobody must wait on it. */
const SEND_TIMEOUT_MS = 8000;

export interface Email {
  to: string;
  subject: string;
  text: string;
  /** The sender's name, put before ALERT_EMAIL_FROM's address: "Lifafa". Unset, ALERT_EMAIL_FROM as it is. */
  fromName?: string;
}

/** ALERT_EMAIL_FROM, or Resend's test sender; with fromName, the same address under that name. */
function sender(fromName: string | undefined): string {
  const from = (process.env.ALERT_EMAIL_FROM ?? "").trim() || RESEND_TEST_SENDER;

  if (fromName === undefined) {
    return from;
  }

  const address = /<([^>]+)>/.exec(from)?.[1] ?? from;

  return `${fromName} <${address}>`;
}

/**
 * Sends one plain-text email. True once Resend has taken it.
 * logAs: what a failure is logged as (an owner alert gives its whole text).
 */
export async function sendEmail(email: Email, logAs: string): Promise<boolean> {
  const key = (process.env.RESEND_API_KEY ?? "").trim();

  if (key.length === 0) {
    console.error(`[email] NOT SENT (RESEND_API_KEY is not set). ${logAs}`);
    return false;
  }

  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: sender(email.fromName), to: [email.to], subject: email.subject, text: email.text }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });

    if (!response.ok) {
      console.error(`[email] NOT SENT (Resend answered ${response.status}: ${(await response.text()).slice(0, 300)}). ${logAs}`);
      return false;
    }

    return true;
  } catch (cause: unknown) {
    console.error(`[email] NOT SENT (${String(cause)}). ${logAs}`);
    return false;
  }
}

export async function sendOwnerAlert(
  subject: string,
  lines: readonly string[],
): Promise<boolean> {
  const text = lines.join("\n");
  const to = (process.env.PAYMENT_ALERT_EMAIL ?? "").trim();
  const logAs = `[alert] ${subject}\n${text}`;

  if (to.length === 0) {
    console.error(`[email] NOT SENT (PAYMENT_ALERT_EMAIL is not set). ${logAs}`);
    return false;
  }

  return sendEmail({ to, subject, text }, logAs);
}
