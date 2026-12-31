/**
 * Sign in with a code sent by email: what can go wrong, told apart, and what
 * the host is told (components/auth/EmailCodeForm.tsx). Each reason is also
 * the value Clarity's login_email_code_failed is tagged with.
 *
 * Supabase sends the code (6 digits, valid for 10 minutes) through Resend,
 * from Lifafa <login@getlifafa.co.in>.
 */

/** How long a code is good for, as set in Supabase. */
export const CODE_LIFETIME_MS = 10 * 60 * 1000;

/** How long before another code may be asked for. Supabase allows one a minute per address. */
export const RESEND_COOLDOWN_MS = 60 * 1000;

/**
 * How long the host looks for the code before the page says what else may be
 * wrong. A code that arrives does so within seconds; one that does not is
 * mostly for an inbox with no space left, which the sender hears about only
 * much later.
 */
export const LATE_CODE_MS = 45 * 1000;

/** Wrong codes in a row before the host is asked to send a new one. */
export const MAX_WRONG_TRIES = 5;

export const CODE_LENGTH = 6;

export type CodeFailure =
  | "offline"
  | "network"
  | "invalid_email"
  | "send_limit"
  | "not_allowed"
  | "send_error"
  | "wrong"
  | "expired"
  | "too_many_tries"
  | "verify_error";

export const CODE_FAILURE_MESSAGES: Record<CodeFailure, string> = {
  offline: "You are offline. Connect to the internet, then try again.",
  network: "Could not reach the sign in service. Check your connection and try again.",
  invalid_email: "Please enter your full email address, like name@gmail.com.",
  send_limit: "Too many codes were asked for. Please wait a few minutes, then send a new code.",
  not_allowed: "Sign in by email is not available right now. Please try again shortly.",
  send_error: "Could not send the code. Please try again.",
  wrong: "That code is not right. Check the newest email from Lifafa and try again.",
  expired: "That code has expired. Send a new code and enter the newest one.",
  too_many_tries: "Too many tries. Please wait a few minutes, then send a new code.",
  verify_error: "Could not check the code. Please try again.",
};

/**
 * A code sent from this browser, kept until it is used or has expired, so the
 * code step survives a reload (components/auth/EmailCodeForm.tsx). A host
 * leaves the page to read the email, and Instagram's browser often reloads it
 * on their return; asking again would send a new code and make the one they
 * have useless.
 */
const SENT_CODE_KEY = "lifafa:email-code";

export interface SentCode {
  email: string;
  sentAt: number;
}

export function rememberSentCode(email: string, sentAt: number): void {
  try {
    window.localStorage.setItem(SENT_CODE_KEY, JSON.stringify({ email, sentAt } satisfies SentCode));
  } catch {
    /* No storage: a reload goes back to the email step, as before. */
  }
}

export function forgetSentCode(): void {
  try {
    window.localStorage.removeItem(SENT_CODE_KEY);
  } catch {
    /* Nothing to forget. */
  }
}

/** The code sent from this browser, while it still works; an expired or unreadable one is forgotten. */
export function sentCode(now: number = Date.now()): SentCode | null {
  try {
    const raw = window.localStorage.getItem(SENT_CODE_KEY);

    if (raw === null) {
      return null;
    }

    const saved = JSON.parse(raw) as Partial<SentCode> | null;
    const age = typeof saved?.sentAt === "number" ? now - saved.sentAt : Number.NaN;

    if (
      typeof saved?.email !== "string" ||
      !looksLikeEmail(saved.email) ||
      !(age >= 0 && age < CODE_LIFETIME_MS)
    ) {
      window.localStorage.removeItem(SENT_CODE_KEY);
      return null;
    }

    return { email: saved.email, sentAt: saved.sentAt as number };
  } catch {
    forgetSentCode();
    return null;
  }
}

/** A plain check that catches typing slips; Supabase has the final word. */
export function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/** Endings nobody has, typed for ".com". */
const WRONG_COM = /\.(?:con|cim|vom|xom|cpm|ocm|cmo|comm|coom)$/;

/**
 * Slips of the big mail services, each a domain that is not one of theirs.
 * Listed one by one, not guessed by likeness: mail.com, email.com and
 * ymail.com are one letter from gmail.com and are real.
 */
const DOMAIN_SLIPS: Record<string, string> = {
  "gmail.co": "gmail.com",
  "gmail.cm": "gmail.com",
  "gmail.om": "gmail.com",
  "gmail.in": "gmail.com",
  "gmail.co.in": "gmail.com",
  "gmai.com": "gmail.com",
  "gmal.com": "gmail.com",
  "gmil.com": "gmail.com",
  "gmial.com": "gmail.com",
  "gmali.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gmaill.com": "gmail.com",
  "gnail.com": "gmail.com",
  "gmsil.com": "gmail.com",
  "gmeil.com": "gmail.com",
  "gimail.com": "gmail.com",
  "ggmail.com": "gmail.com",
  "yahoo.co": "yahoo.com",
  "yaho.com": "yahoo.com",
  "yahooo.com": "yahoo.com",
  "hotmail.co": "hotmail.com",
  "hotmial.com": "hotmail.com",
  "outlook.co": "outlook.com",
  "outlok.com": "outlook.com",
};

/**
 * The address probably meant by one with a slip after the "@" ("name@gmail.co"),
 * or null when nothing looks wrong. Only ever a question to the host: they may
 * keep what they typed.
 */
export function emailSuggestion(address: string): string | null {
  const at = address.lastIndexOf("@");

  if (at < 1) {
    return null;
  }

  const typed = address.slice(at + 1);
  /* A full stop from the phone's double space, or a comma, at the very end. */
  const ended = typed.replace(/[.,;]+$/, "").replace(WRONG_COM, ".com");
  const meant = DOMAIN_SLIPS[ended] ?? ended;

  return meant === typed ? null : `${address.slice(0, at)}@${meant}`;
}

/**
 * The code in whatever was typed, pasted or filled in: "123456", "123 456",
 * or a whole line from the email ("Your code is 123456"). A run of exactly six
 * digits wins over the digits gathered from the whole text, so a date or a
 * number elsewhere in a pasted line does not get mixed in.
 */
export function codeFrom(text: string): string {
  const run = /(?:^|\D)(\d{3}[\s-]?\d{3})(?!\d)/.exec(text);

  if (run?.[1] !== undefined) {
    return run[1].replace(/\D/g, "");
  }

  return text.replace(/\D/g, "").slice(0, CODE_LENGTH);
}

/*
  Supabase's errors, read by their shape rather than with its own isAuthApiError:
  importing that would bring the whole sign-in client into the page's first
  download, which it is kept out of (lib/supabase/loadClient.ts).
*/
interface ApiError {
  name: "AuthApiError";
  message: string;
  status?: number;
  code?: string;
}

function isApiError(error: unknown): error is ApiError {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { name?: unknown }).name === "AuthApiError"
  );
}

function isNetworkFailure(error: unknown): boolean {
  return (
    error instanceof TypeError ||
    (typeof error === "object" &&
      error !== null &&
      (error as { name?: unknown }).name === "AuthRetryableFetchError")
  );
}

function offline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

/**
 * Seconds Supabase asks the host to wait before another code: its message is
 * "For security purposes, you can only request this after 37 seconds."
 */
export function waitSecondsFrom(error: unknown): number | null {
  if (!isApiError(error)) {
    return null;
  }

  const match = /after (\d+) seconds?/i.exec(error.message);
  return match?.[1] === undefined ? null : Number(match[1]);
}

/** Why signInWithOtp did not send a code. */
export function sendFailure(error: unknown): CodeFailure {
  if (offline()) {
    return "offline";
  }

  if (isNetworkFailure(error)) {
    return "network";
  }

  if (isApiError(error)) {
    switch (error.code) {
      case "over_email_send_rate_limit":
      case "over_request_rate_limit":
        return "send_limit";
      case "email_address_invalid":
      case "validation_failed":
        return "invalid_email";
      case "signup_disabled":
      case "otp_disabled":
      case "email_provider_disabled":
      case "email_address_not_authorized":
        return "not_allowed";
    }

    if (error.status === 429) {
      return "send_limit";
    }
  }

  return "send_error";
}

/**
 * Why verifyOtp did not accept a code.
 *
 * Supabase answers a wrong code and an old one the same way ("Token has
 * expired or is invalid", otp_expired), so they are told apart by the clock:
 * a code older than its 10 minutes has expired, anything sooner was mistyped
 * or is from an earlier email (a new code replaces the one before).
 */
export function verifyFailure(error: unknown, sentAt: number, now = Date.now()): CodeFailure {
  if (offline()) {
    return "offline";
  }

  if (isNetworkFailure(error)) {
    return "network";
  }

  if (isApiError(error)) {
    if (error.code === "over_request_rate_limit" || error.status === 429) {
      return "too_many_tries";
    }

    if (
      error.code === "otp_expired" ||
      error.code === "invalid_credentials" ||
      error.status === 403
    ) {
      return now - sentAt >= CODE_LIFETIME_MS ? "expired" : "wrong";
    }
  }

  return "verify_error";
}
