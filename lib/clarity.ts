/**
 * Microsoft Clarity: heatmaps and session recordings, to see how hosts use
 * the site.
 *
 * HOSTS ONLY, NEVER GUESTS. Clarity runs on the home page (and its pricing
 * section), /create (the editor, and the saved card's checkout), /login,
 * /reviews and the sample invitations under /demo (a template's live demo,
 * and the home page's sample), and the birthday wish's landing page, its
 * sample, its editor and its maker's page (/wishes, /wishes/demo,
 * /wishes/create, /wishes/<id>), the list in clarityAllowedOn below: a
 * visitor there is choosing a design or reviewing their own, and the card is
 * a made-up wedding. It never runs on a
 * guest's invitation (/i), check-in, the host's dashboard or /admin, nor on a
 * birthday wish as its birthday person opens it (/w/<code>). Guests
 * have not agreed to be recorded. The Meta pixel runs on the same samples
 * and the same wish pages (lib/metaPixel.ts).
 *
 * PRODUCTION DOMAIN ONLY. Off unless NEXT_PUBLIC_CLARITY_ID is set, the build
 * is a production one, and the page is served from getlifafa.co.in. So
 * localhost and Vercel preview addresses never load it.
 *
 * LEAVING AN ALLOWED PAGE. Clarity follows client-side navigation itself: it
 * wraps history.pushState and, when the address changes, stops and starts
 * again 250ms later, wherever the host now is. A host can go from the saved
 * card on /create to their guest list or their invitation without a page
 * load, so that restart would record a guest page. guardClarityNavigation
 * below stops Clarity before the address changes, and starts it again only if
 * the new page is allowed. Clarity's own restart then never fires: it only
 * schedules one while it is running.
 *
 * Host-typed text on the allowed pages is masked with data-clarity-mask: the
 * editor's fields, the card preview, the help form and the review form, and
 * on a sample the reply form and its answer, where a visitor may type their
 * own name.
 */

const CLARITY_ID = (process.env.NEXT_PUBLIC_CLARITY_ID ?? "").trim();

const PRODUCTION_HOSTS: ReadonlySet<string> = new Set([
  "getlifafa.co.in",
  "www.getlifafa.co.in",
]);

/** Each with everything under it. "/" is the home page alone. */
const ALLOWED_PREFIXES = ["/create", "/login", "/reviews"];

/** A sample invitation: /demo/<template>, or /demo/nikah. One segment, nothing under it. */
const SAMPLE_PATH = /^\/demo\/[a-z0-9-]+$/;

/**
 * The birthday wish's maker: its landing page (/wishes), its sample
 * (/wishes/demo), its editor, and their page for one saved wish (/wishes/<id>,
 * an id and nothing under it). Never /w/<code>, the birthday person's own page.
 */
const WISH_MAKER_PATH = /^\/wishes(\/(demo|create|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}))?$/;

type ClarityFn = ((...args: unknown[]) => void) & {
  q?: unknown[];
  /** Set by clarity.js once it has loaded: its version. */
  v?: unknown;
  /** Set by Clarity's tag once it has injected clarity.js. */
  t?: boolean;
};

declare global {
  interface Window {
    clarity?: ClarityFn;
  }
}

/** Whether this build may load Clarity at all. */
export function clarityEnabled(): boolean {
  return CLARITY_ID.length > 0 && process.env.NODE_ENV === "production";
}

/** Whether Clarity may run on this path. An allow list: new routes stay out until added. */
export function clarityAllowedOn(pathname: string): boolean {
  return (
    pathname === "/" ||
    SAMPLE_PATH.test(pathname) ||
    WISH_MAKER_PATH.test(pathname) ||
    ALLOWED_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    )
  );
}

/** Whether this page is served from the production domain. */
export function clarityHostAllowed(): boolean {
  return PRODUCTION_HOSTS.has(window.location.hostname);
}

/** Microsoft's official snippet, with this build's project id. */
export function claritySnippet(): string {
  return `(function(c,l,a,r,i,t,y){
    c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
    t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
    y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
})(window, document, "clarity", "script", ${JSON.stringify(CLARITY_ID)});`;
}

/**
 * running: loading, or recording. paused: stopped by us, on a page it may not
 * see. off: the host left for such a page before clarity.js had loaded, so it
 * is kept from loading at all for the rest of this page's life.
 */
let state: "running" | "paused" | "off" = "running";
let guarded = false;
/** The address Clarity last saw, without its fragment. */
let current = "";

/** An address without its fragment, as Clarity compares them. */
function pageOf(href: string | URL): string {
  const url = new URL(href, window.location.href);
  url.hash = "";
  return url.href;
}

/**
 * Before the address changes to `next`. Stops Clarity if it is running, and
 * answers whether to start it again once the new page is in place.
 */
function leave(next: string): boolean {
  const allowed = clarityAllowedOn(new URL(next).pathname);

  if (state === "off") {
    return false;
  }

  if (state === "paused") {
    if (allowed) {
      state = "running";
    }

    return allowed;
  }

  const clarity = window.clarity;

  if (clarity?.v === undefined) {
    /*
      Not loaded yet. Allowed, it starts on the new page when it loads.
      Otherwise a function carrying `v` and `t` takes its place: both
      Clarity's tag and clarity.js read that as "Clarity is already here",
      and neither starts.
    */
    if (!allowed) {
      window.clarity = Object.assign(() => undefined, { v: "off", t: true, q: [] });
      state = "off";
    }

    return false;
  }

  clarity("stop");
  state = allowed ? "running" : "paused";

  return allowed;
}

function arrive(start: boolean): void {
  current = pageOf(window.location.href);

  if (start) {
    window.clarity?.("start");
  }
}

function wrap(method: "pushState" | "replaceState"): void {
  const original = window.history[method];

  window.history[method] = function (
    this: History,
    data: unknown,
    unused: string,
    url?: string | URL | null,
  ): void {
    const next = url === undefined || url === null ? current : pageOf(url);
    const start = next !== current ? leave(next) : false;

    original.call(this, data, unused, url);
    arrive(start);
  };
}

/**
 * Installs the stop-before-leaving guard. Called once, before the snippet is
 * put on the page, so the guard is in place before Clarity starts.
 *
 * Back and forward: a capturing listener on window runs before Clarity's own
 * (which does not capture, and is added later). Stopping Clarity removes its
 * listener, so it is not called for that navigation and schedules nothing.
 */
export function guardClarityNavigation(): void {
  if (guarded) {
    return;
  }

  guarded = true;
  current = pageOf(window.location.href);
  wrap("pushState");
  wrap("replaceState");

  window.addEventListener(
    "popstate",
    () => {
      const next = pageOf(window.location.href);

      if (next !== current) {
        arrive(leave(next));
      }
    },
    { capture: true },
  );
}

/**
 * The sign-in funnel, as Clarity custom events: to see where hosts with a
 * card leave between "Save and continue" and their account. Clarity only,
 * never the Meta pixel.
 *
 * - login_view_with_card: the sign-in page showed the visitor's own card.
 * - login_google_click: Continue with Google was pressed.
 * - login_email_code_sent: a sign-in code was sent by email (the first, or a
 *   new one).
 * - login_email_code_restored: back on the sign-in page (a reload, or the
 *   page opened again) with a code sent from this browser still good, the
 *   code step came back without a new code.
 * - login_email_suggested: the address had a slip (gmail.co), and the page
 *   asked whether the right one was meant.
 * - login_email_code_late: no code entered 45 seconds after it was sent, so
 *   the page said what may be wrong (a full inbox) and what else to use.
 * - login_email_code_verified: the code was accepted.
 * - login_email_code_failed: sending or checking a code failed. Why is the
 *   session's login_email_code_failed_reason tag (lib/auth/emailCode.ts).
 * - login_success: back from a sign in (marked by app/auth/callback/route.ts
 *   in SIGNED_IN_COOKIE, read by components/analytics/Clarity.tsx).
 * - handoff_open_failed: from Instagram's or Facebook's browser, "Open in
 *   Chrome" (Safari) on /login did not open it, or the card could not be
 *   saved for it (components/browser/OpenInChromePrompt.tsx).
 */
export type ClarityEventName =
  | "login_view_with_card"
  | "login_google_click"
  | "login_email_code_sent"
  | "login_email_code_restored"
  | "login_email_suggested"
  | "login_email_code_late"
  | "login_email_code_verified"
  | "login_email_code_failed"
  | "login_success"
  | "handoff_open_failed"
  /* "Save and continue" measured from the press to the saved card on screen (lib/saveTiming.ts). */
  | "save_timing"
  /* The saved card had not opened 8 seconds after the save, so the page was loaded directly. */
  | "save_watchdog"
  /* Back from sign in, the saved card had not opened 8 seconds after its save, so it was loaded directly. */
  | "open_saved_fallback"
  /*
    "Save and continue" pressed on a new card; the session's
    save_and_continue_step tag says on which step (preview, the last step, for
    every card made since the four-step flow; details or customize before it).
  */
  | "save_and_continue_click"
  /* Back from sign-in on an empty gallery, with no card to bring back (components/wizard/Wizard.tsx). */
  | "card_lost_after_login"
  /* Back from sign-in with the handoff gone, and the card brought back from this phone's autosave. */
  | "card_restored_after_login"
  /*
    A card unsaved in this browser (or handed over from Instagram's or
    Facebook's) saved to the account as the host arrived from signing in,
    whichever way they signed in (lib/signInCard.ts, components/wizard/Wizard.tsx).
  */
  | "card_saved_after_signin"
  /*
    Signed in with no invitation and no card in this browser: sent on from the
    dashboard to the gallery with "Start your card" (app/dashboard/page.tsx).
  */
  | "no_card_after_signin"
  /*
    A new card's details form first filled past 50 percent, then past 100
    percent, once each per page; the details_progress_pct tag says which
    (components/create/DetailsProgress.tsx).
  */
  | "details_progress"
  /*
    The "open in Chrome" sheet a visitor in Instagram's or Facebook's browser
    meets once per session on /create or a demo: shown, its main button
    pressed (Open in Chrome, or Copy link on an iPhone), and "Continue here"
    (components/browser/StartInChromeSheet.tsx).
  */
  | "open_in_chrome_shown"
  | "open_in_chrome_click"
  | "continue_here_click"
  /* "Crafting your card…" came up, after Save and continue on the last step (components/wizard/CraftingScreen.tsx). */
  | "crafting_screen_shown"
  /* The payment page of a card just saved, "Your card is ready" (components/wizard/WizardSaved.tsx). */
  | "pay_page_shown"
  /* Its main button, "Pay ₹699 and share with your guests", pressed (components/dashboard/PublishButton.tsx). */
  | "pay_click"
  /*
    A WhatsApp help chat opened; the session's whatsapp_click_from tag says
    which: "floating" (the round button), "pay_page" (the button under Pay),
    "music" (step 3's "Want your own song?", components/wizard/MusicPicker.tsx)
    or "link" (a "Chat on WhatsApp" in a line of text). components/legal/WhatsAppLink.tsx.
  */
  | "whatsapp_click"
  /*
    The bar at the foot of a template's live demo (/demo/<template>, on a
    phone): "Make this card", which opens the wizard's details on that
    design, and "Explore more designs", which opens the gallery
    (components/invite/DemoCreateBar.tsx).
  */
  | "demo_make_click"
  | "demo_explore_click"
  /*
    The home page's "Everything on one card" (components/landing/FeaturePhoneTour.tsx):
    the visitor's first scroll inside its phone (once per page), a tap on one
    of its notes, and its "Open the full demo" link.
  */
  | "feature_phone_scroll"
  | "feature_note_tap"
  | "feature_demo_click"
  /*
    Reviews: "Write a review" pressed (the home page's Reviews section, or the
    button at the top of /reviews; components/reviews/WriteReviewLink.tsx),
    and a review posted and live (components/reviews/ReviewForm.tsx).
  */
  | "review_write_click"
  | "review_submit"
  /*
    The pinned reviews' ticker under /create's progress bar tapped, which
    opens /reviews (components/reviews/ReviewTicker.tsx).
  */
  | "review_ticker_tap"
  /*
    The birthday wish's editor (components/wish/editor/WishEditor.tsx):
    opened, "Preview dekho" pressed, "Save karo aur link pao" pressed, and
    the wish saved to the maker's account.
  */
  | "wish_editor_open"
  | "wish_preview_click"
  | "wish_save_click"
  | "wish_saved"
  /*
    Paying for and sharing a saved wish, on its page (/wishes/<id>):
    "Pay Rs 149 and share" pressed (components/wish/editor/WishPayBox.tsx),
    the page showing the wish paid after a payment from that tab
    (WishOwnerView.tsx), and "Copy link" or "Send on WhatsApp" pressed, the
    session's wish_share_via tag saying which (WishShareBox.tsx).
  */
  | "wish_pay_click"
  | "wish_paid"
  | "wish_share_click"
  /*
    The personal 16% offer (lib/personalOffer.ts): made by a sign-in (marked
    in PERSONAL_OFFER_MADE_COOKIE, sent from the first page Clarity runs on),
    applied on the payment step (the code in the coupon field, put there by
    the page or typed; components/dashboard/CouponField.tsx), and its hour
    run out while a page showing it was open
    (components/offers/PersonalOfferBar.tsx). Once each per page.
  */
  | "personal_offer_created"
  | "personal_offer_applied"
  | "personal_offer_expired";

/** Set for a few minutes by a successful sign in; holds "1" and nothing else. */
export const SIGNED_IN_COOKIE = "lifafa_signed_in";

/**
 * Set by the sign-in routes when that sign-in made the account's personal
 * offer (lib/auth/signInExits.ts); read and cleared by the first page Clarity
 * runs on, as SIGNED_IN_COOKIE is, for personal_offer_created.
 */
export const PERSONAL_OFFER_MADE_COOKIE = "lifafa_offer_made";

/**
 * Sends one event, where Clarity runs. Clarity's tag may not have loaded yet
 * (on /create it waits for the page), so its usual queue is put in place
 * first and the event waits in it; the tag keeps that queue when it arrives.
 * Off the pages and addresses Clarity is allowed on, nothing is sent.
 */
export function clarityEvent(name: ClarityEventName): void {
  if (typeof window === "undefined") {
    return;
  }

  if (window.clarity === undefined) {
    if (!clarityEnabled() || !clarityHostAllowed() || !clarityAllowedOn(window.location.pathname)) {
      return;
    }

    const queue: ClarityFn = Object.assign(
      (...args: unknown[]): void => {
        (queue.q ??= []).push(args);
      },
      { q: [] as unknown[] },
    );
    window.clarity = queue;
  }

  try {
    window.clarity("event", name);
  } catch {
    /* Measuring must never break the page. */
  }
}

/**
 * Tags the session with a value (a timing, a phase), where Clarity runs, on
 * the same terms as clarityEvent: Clarity filters sessions by tag, and an
 * event alone carries no number. Values are strings, as Clarity takes them.
 */
export function claritySet(key: string, value: string): void {
  if (typeof window === "undefined") {
    return;
  }

  if (window.clarity === undefined) {
    if (!clarityEnabled() || !clarityHostAllowed() || !clarityAllowedOn(window.location.pathname)) {
      return;
    }

    const queue: ClarityFn = Object.assign(
      (...args: unknown[]): void => {
        (queue.q ??= []).push(args);
      },
      { q: [] as unknown[] },
    );
    window.clarity = queue;
  }

  try {
    window.clarity("set", key, value);
  } catch {
    /* Measuring must never break the page. */
  }
}
