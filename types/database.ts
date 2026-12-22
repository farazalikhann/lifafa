import { cardLanguage } from "@/lib/cardLanguage";
import { DEFAULT_SECTION_ORDER, rsvpEnabled } from "@/lib/cardSections";
import { withContactBlock } from "@/lib/contacts";
import type { CardConfig } from "@/types/card";
import type { CoverAnimationId } from "@/types/coverAnimation";
import type { Coordinates, WeatherThemeId } from "@/types/weather";
import type { CardBlock } from "@/types/customSection";
import type { EventDraft } from "@/types/event";
import type { Guest, RsvpStatus } from "@/types/guest";

/**
 * Hand-written database types, matching the migrations in supabase/migrations.
 *
 * Hand-written rather than generated, because generated types would be one more
 * thing to regenerate before the schema is settled — and because the jsonb
 * columns are the interesting part, and a generator can only ever type those as
 * `Json`. Here they carry their real shapes, CardConfig and EventDraft.
 *
 * The app types in types/event.ts and types/guest.ts are NOT renamed to match
 * the database. The database speaks snake_case because Postgres does; the app
 * speaks camelCase because TypeScript does. The converters at the bottom of
 * this file are the single place those two vocabularies meet, so a column
 * rename lands in exactly one file.
 */

/* ────────────────────────── Row shapes ────────────────────────── */

/*
  Type aliases, not interfaces, throughout this file. postgrest-js requires each
  Row/Insert/Update to satisfy Record<string, unknown>, and only an object type
  alias picks up TypeScript's implicit index signature — an interface fails that
  check, which collapses the whole schema to `never` and turns every query into
  an unhelpful "not assignable to type 'never'".
*/

export type EventRow = {
  id: string;
  host_id: string;
  invite_code: string;
  /** A CardConfig, stored verbatim. */
  card_config: CardConfig;
  /** An EventDraft, stored verbatim. */
  event_draft: EventDraft;
  is_paid: boolean;
  payment_id: string | null;
  /**
   * The id of the opening animation, from types/coverAnimation.ts.
   *
   * `string`, not CoverAnimationId, and that is deliberate. This is what came
   * back from Postgres: a row written by an older build, or edited by hand, can
   * carry an id this build has never heard of, and typing the column as the
   * union would be a promise the database has not made. getCoverAnimation()
   * turns whatever is here into a real option. Null means the host was never
   * asked — every event saved before covers existed.
   */
  cover_animation: string | null;
  /**
   * Whether guests see the weather on the card.
   *
   * Null is "never asked", which reads the same as false everywhere: the card
   * tests for `=== true`, so an event saved before 0004 shows nothing.
   */
  show_weather: boolean | null;
  /**
   * The venue, resolved once at save time by lib/weather.ts.
   *
   * Stored rather than looked up per page load. The venue is free text inside
   * event_draft and geocoding it on a card three hundred guests are opening
   * would be three hundred lookups of an answer that never changes.
   */
  latitude: number | null;
  longitude: number | null;
  /** A WeatherThemeId, or null. `string` for the same reason cover_animation is. */
  weather_theme: string | null;
  /**
   * Whether the host has switched on QR check-in at the door.
   *
   * `boolean` like is_paid rather than `boolean | null` like show_weather: the
   * column is NOT NULL DEFAULT false (0005), so a row that has it always holds
   * an answer. A row read before 0005 is applied has no key at all, which is
   * why toStoredEvent tests it with `=== true` rather than reading it straight.
   */
  qr_checkin_enabled: boolean;
  /*
    The lock and change limits (0013; see lib/eventLock.ts). Optional because
    a row read before 0013 is applied has none of them, and the guest's read
    (event_by_invite_code) never projects them. Written only by the database
    trigger and the admin: the trigger puts back any value a host sends.
  */
  /** The end date the invitation was paid with. */
  original_end_date?: string | null;
  date_change_count?: number;
  name_change_count?: number;
  /** Until when an admin has lifted the lock on an ended invitation. */
  edit_unlocked_until?: string | null;
  /**
   * The admin's switch for invite links per function (0023; lib/inviteLinks.ts).
   * Optional because a row read before 0023 is applied has no such key, which
   * reads as off. Only the server changes it: a host's value is put back by
   * the events_guard_invite_links trigger.
   */
  invite_links_enabled?: boolean;
  created_at: string;
  updated_at: string;
}

/**
 * What an insert may carry.
 *
 * The generated and defaulted columns are optional; host_id is not, because
 * the events_insert_own policy checks it against auth.uid() and an insert
 * without it is refused.
 */
export type EventInsert = {
  id?: string;
  host_id: string;
  invite_code: string;
  card_config: CardConfig;
  event_draft: EventDraft;
  is_paid?: boolean;
  payment_id?: string | null;
  cover_animation?: string | null;
  show_weather?: boolean | null;
  latitude?: number | null;
  longitude?: number | null;
  weather_theme?: string | null;
  qr_checkin_enabled?: boolean;
}

/** Every field a host may change. Ownership and identity are not among them. */
export type EventUpdate = Partial<
  Pick<
    EventRow,
    | "card_config"
    | "event_draft"
    | "is_paid"
    | "payment_id"
    | "invite_code"
    | "cover_animation"
    | "show_weather"
    | "latitude"
    | "longitude"
    | "weather_theme"
    | "qr_checkin_enabled"
    /*
      The admin's, through the service role. A host's value for any of these
      is put back by the events_guard_card_edits trigger (0013).
    */
    | "edit_unlocked_until"
    | "date_change_count"
    | "name_change_count"
    /* The admin's switch (0023), through the service role only. */
    | "invite_links_enabled"
  >
>;

export type GuestRow = {
  id: string;
  event_id: string;
  name: string;
  /**
   * Null for a reply that gave none, which 0007 allows from a guest who is not
   * coming. Never null on an acceptance — submit_reply still refuses one.
   */
  phone: string | null;
  rsvp: RsvpStatus;
  accompanying_count: number;
  message: string | null;
  responded_at: string | null;
  checked_in: boolean;
  checked_in_at: string | null;
  /**
   * The secret on a guest's check-in pass, from 0006. Issued by a trigger the
   * first time the row is accepted and never changed after; null for a reply
   * that has never been a yes. Deliberately absent from GuestInsert and
   * GuestUpdate: no caller mints or edits one.
   */
  checkin_token: string | null;
  /**
   * The extra link this reply came through (0023), null for the card's own
   * link. Absent before 0023 is applied, which reads the same. Written only by
   * submit_link_reply and submit_reply.
   */
  invite_link_id?: string | null;
  created_at: string;
}

type GuestInsert = {
  id?: string;
  event_id: string;
  name: string;
  phone: string;
  rsvp: RsvpStatus;
  accompanying_count?: number;
  message?: string | null;
  responded_at?: string | null;
  checked_in?: boolean;
  checked_in_at?: string | null;
}

/**
 * What a host may change on a guest row — in practice the door scanner.
 * event_id, name and phone are absent: correcting those is a different feature
 * with different consequences, and leaving them out means a check-in cannot
 * accidentally rewrite who a guest is.
 */
type GuestUpdate = Partial<
  Pick<GuestRow, "rsvp" | "accompanying_count" | "message" | "checked_in" | "checked_in_at">
>;

/** One extra link of an invitation (0023; lib/inviteLinks.ts). */
export type InviteLinkRow = {
  id: string;
  event_id: string;
  /** In the invite code's alphabet and length; minted by lib/inviteCode.ts. */
  code: string;
  label: string;
  /** "primary" for the card's main event, "sub-N" for the others. Never empty. */
  sub_event_ids: string[];
  created_at: string;
}

type InviteLinkInsert = {
  id?: string;
  event_id: string;
  code: string;
  label: string;
  sub_event_ids: string[];
}

/** What a host may change: the name and the functions. The trigger keeps the rest. */
type InviteLinkUpdate = Partial<Pick<InviteLinkRow, "label" | "sub_event_ids">>;

/** One birthday wish (0025; lib/wish/stored.ts is the shape of `data`). */
export type WishRow = {
  id: string;
  host_id: string;
  /** The birthday person's credential, /w/<code>: the invite code's alphabet and length. */
  code: string;
  /** A StoredWish (lib/wish/stored.ts), read back through readStoredWish: never trusted as it is. */
  data: unknown;
  birthday_date: string | null;
  is_paid: boolean;
  payment_id: string | null;
  created_at: string;
  updated_at: string;
}

type WishInsert = {
  id?: string;
  host_id: string;
  code: string;
  data: unknown;
  birthday_date?: string | null;
}

/**
 * What a maker may change: data and birthday_date. The trigger keeps the rest
 * whatever is sent. is_paid and payment_id are the webhook's, written with the
 * service role only (lib/db/applyPayment.ts); from a maker's session 0025's
 * trigger puts them back.
 */
type WishUpdate = Partial<Pick<WishRow, "data" | "birthday_date" | "is_paid" | "payment_id">>;

/**
 * A reaction or a few words back from the birthday person (0028). Written
 * with the service role only (lib/wish/replyActions.ts); a maker reads the
 * replies to their own wishes through RLS.
 */
export type WishReplyRow = {
  id: string;
  wish_id: string;
  /** A key of WISH_REACTIONS (lib/wish/replies.ts), or null. */
  reaction: string | null;
  /** Up to 200 characters, never blank, or null. At least one of the two is set. */
  message: string | null;
  /** When the maker was emailed about it; null when it came within 10 minutes of an emailed one. */
  emailed_at: string | null;
  created_at: string;
};

type WishReplyInsert = {
  id?: string;
  wish_id: string;
  reaction?: string | null;
  message?: string | null;
};

/** Only the email claim is ever undone (lib/wish/replyEmail.ts). */
type WishReplyUpdate = { emailed_at?: string | null };

/**
 * The shape event_by_invite_code() returns.
 *
 * Deliberately narrower than EventRow: the function projects only the
 * guest-facing columns, so host_id, payment_id and the timestamps are absent
 * here by design rather than by omission.
 */
export type EventByInviteCodeRow = {
  id: string;
  invite_code: string;
  card_config: CardConfig;
  event_draft: EventDraft;
  is_paid: boolean;
  /* Projected by 0003. The cover is drawn for the guest, so the guest read needs it. */
  cover_animation: string | null;
  /* Projected by 0004, for the same reason: the weather is drawn for the guest. */
  show_weather: boolean | null;
  latitude: number | null;
  longitude: number | null;
  weather_theme: string | null;
  /* Projected by 0006, so the guest's page knows whether to offer a pass. */
  qr_checkin_enabled: boolean;
}

/**
 * One payment attempt against one invitation (0009).
 *
 * A row per ORDER, not per invitation: a host who dismisses a checkout and
 * starts another leaves two rows, at most one of which is ever 'paid'. See the
 * note at the top of 0009_payments.sql.
 */
type PaymentRow = {
  id: string;
  /**
   * The invitation this order is for. Null on a birthday wish's order (0026),
   * which names its wish in wish_id instead: exactly one of the two is set.
   */
  event_id: string | null;
  /**
   * The birthday wish this order is for (0026), or null for an invitation's.
   * Undefined when read with "*" before 0026 is applied: read it as
   * `row.wish_id ?? null`.
   */
  wish_id?: string | null;
  /** Null on a free row (0014): no Razorpay order was made. */
  razorpay_order_id: string | null;
  /** Null until a payment settles the order. */
  razorpay_payment_id: string | null;
  /** Paise, never rupees. ₹999 is 99900. */
  amount: number;
  status: PaymentStatus;
  /**
   * The coupon this order was placed with, uppercase, or null (0010).
   *
   * A copy of the code rather than a reference to the coupon row, and that is
   * the point: it records what happened at the moment of the order. A coupon
   * can be deactivated or edited afterwards and this does not move, so an
   * affiliate's commission is worked out from facts rather than from whatever
   * the coupons table happens to say today.
   */
  coupon_code: string | null;
  /**
   * Paise taken off the list price for this order (0010). Zero when no coupon
   * was used, which is every row written before this column existed.
   *
   * `amount` is what was actually charged; this is what was not. The two
   * together are the whole story of one order, and neither is derivable from
   * the other once the list price changes.
   */
  discount_amount: number;
  created_at: string;
  /** Set at the moment status becomes 'paid', null otherwise. */
  paid_at: string | null;
  /**
   * How the invitation was paid for (0014). 'razorpay' is money captured; the
   * other two are free, with amount 0 and discount_amount the full price.
   */
  method: PaymentMethod;
  /** Why an admin gave it away. 'complimentary' rows only. */
  reason: string | null;
  /** The admin username that gave it away. 'complimentary' rows only. */
  granted_by: string | null;
}

/** The three values 0014's check constraint allows. */
export type PaymentMethod = "razorpay" | "complimentary" | "coupon";

/** The three states 0009's check constraint allows. */
type PaymentStatus = "created" | "paid" | "failed";

/**
 * What an insert may carry.
 *
 * razorpay_payment_id and paid_at are absent: a row is born unsettled, and both
 * are the webhook's to write. status is optional because the column defaults to
 * 'created', which is the only legal value at insert time anyway.
 */
export type PaymentInsert = {
  id?: string;
  razorpay_order_id: string;
  amount: number;
  status?: PaymentStatus;
  /*
    Both optional, because a row written without a coupon is the ordinary case
    and the columns default to null and 0. Both are written at insert time and
    never afterwards — there is no path that adds a coupon to an order that has
    already been placed, which would be a discount applied to a price the host
    has already been shown.
  */
  coupon_code?: string | null;
  discount_amount?: number;
} & (
  /*
    What the order is for: an invitation, or a birthday wish (0026), never
    both and never neither, as 0026's check says. An invitation's row names no
    wish_id at all, so it inserts as it always has, with or without 0026.
  */
  | { event_id: string; wish_id?: never }
  | { wish_id: string; event_id?: never }
);

/**
 * What the webhook may change, and nothing else may.
 *
 * event_id, razorpay_order_id and amount are missing on purpose. The order is
 * what the row IS; rewriting which event it belongs to, or what was charged, is
 * not an update, it is a different row. There is no RLS policy permitting any
 * update at all (0009), so this shape is only ever reachable through the
 * service-role client in lib/supabase/admin.ts.
 */
type PaymentUpdate = Partial<
  Pick<PaymentRow, "razorpay_payment_id" | "status" | "paid_at">
>;

/**
 * A coupon or affiliate code (0010).
 *
 * ONE TABLE FOR TWO THINGS, because they differ in two fields and agree on
 * every other. `type` says which it is; `owner_name` and `commission_per_sale`
 * are the affiliate's half and are null on a plain discount code.
 *
 * NOTHING IN THE BROWSER EVER SEES ONE OF THESE. The table has RLS enabled with
 * no policy at all, so it is unreadable to `anon` and `authenticated` whatever
 * they send. These types exist for the service-role client alone.
 */
export type CouponRow = {
  id: string;
  /** Always uppercase — the database has a check constraint saying so. */
  code: string;
  type: CouponType;
  discount_type: CouponDiscountType;
  /** Whole percent when discount_type is 'percent', paise when it is 'flat'. */
  discount_value: number;
  /** Null means unlimited. */
  max_uses: number | null;
  /** Advanced only by redeem_coupon(), only on a captured payment. */
  used_count: number;
  /** Null means it never expires. */
  expires_at: string | null;
  is_active: boolean;
  /** The affiliate's name. Null on a discount code, required on an affiliate. */
  owner_name: string | null;
  /** Paise owed per captured sale. Null on a discount code. */
  commission_per_sale: number | null;
  created_at: string;
  /**
   * The one invitation this code works on, or null for a code that works on
   * any (0018). Optional because a database without 0018 has no such column,
   * and a row from it is a code for any invitation, as every code was before.
   */
  event_id?: string | null;
  /**
   * The one account that may use this code, or null for a code anyone may use
   * (0027): today only the personal offer made at a sign-in
   * (lib/coupons/personal.ts). Optional because a database without 0027 has no
   * such column, and a row from it is a code for anyone.
   */
  user_id?: string | null;
}

/** A plain price reduction, or one that also owes somebody a commission. */
export type CouponType = "discount" | "affiliate";

/** Whether discount_value is read as a percentage or as paise. */
type CouponDiscountType = "percent" | "flat";

/**
 * What creating a code may carry.
 *
 * `used_count` is absent on purpose. A code is born unused, and a caller able
 * to set the starting count is a caller able to create a code that is already
 * exhausted — or, with a negative number, one that outlives its own limit.
 */
export type CouponInsert = {
  id?: string;
  code: string;
  type: CouponType;
  discount_type: CouponDiscountType;
  discount_value: number;
  max_uses?: number | null;
  expires_at?: string | null;
  is_active?: boolean;
  owner_name?: string | null;
  commission_per_sale?: number | null;
  /** The account a personal code is for (0027). Only lib/coupons/personal.ts sets it. */
  user_id?: string | null;
}

/**
 * What the admin UI may change, which is one field.
 *
 * DELIBERATELY ONLY `is_active`. Editing a live code's discount or its limit
 * would silently rewrite the terms under anyone who has already been given it,
 * and the payments that carry the code would no longer be explainable by the
 * coupon row they name. Deactivate and make a new one; the history stays
 * readable. `used_count` is absent for the same reason it is absent above —
 * only redeem_coupon() touches it, and it does so atomically.
 */
type CouponUpdate = Pick<CouponRow, "is_active">;

/* ─────────────────────────── translation_usage ─────────────────────────── */

/**
 * One successful AI translate in the editor (0011). See the migration for the
 * two rules it lets the server hold, and app/api/translate/route.ts for where
 * it is read and written.
 */
type TranslationUsageRow = {
  id: string;
  user_id: string;
  /** The saved invitation, or null for a card still being made on /create. */
  event_id: string | null;
  /** The editor's id for the card: event_draft.autoTranslation.cardId. */
  draft_id: string;
  /** Characters actually sent to Sarvam. Never the text. */
  chars_sent: number;
  created_at: string;
};

/** Written only by the route, through the service role; no client may insert. */
type TranslationUsageInsert = {
  id?: string;
  user_id: string;
  event_id?: string | null;
  draft_id: string;
  chars_sent: number;
};

/** Nothing about a usage row is ever changed after it is written. */
type TranslationUsageUpdate = Record<string, never>;

/* ──────────────────────────── help_messages ──────────────────────────── */

export type HelpMessageStatus = "new" | "replied" | "closed";
export type HelpMessagePage = "home" | "dashboard";

/**
 * One message sent through the Help bot (0017). Service role only: RLS has no
 * policies, so no browser reads or writes it. See lib/help/actions.ts.
 */
type HelpMessageRow = {
  id: string;
  created_at: string;
  name: string;
  /** An email address or a phone number. */
  contact: string;
  message: string;
  page: HelpMessagePage | null;
  /** The signed-in host, from the session; never from the form. */
  user_id: string | null;
  user_email: string | null;
  event_id: string | null;
  status: HelpMessageStatus;
  admin_note: string | null;
};

type HelpMessageInsert = {
  id?: string;
  name: string;
  contact: string;
  message: string;
  page?: HelpMessagePage | null;
  user_id?: string | null;
  user_email?: string | null;
  event_id?: string | null;
  status?: HelpMessageStatus;
  admin_note?: string | null;
};

/** What the admin may change about a message. */
type HelpMessageUpdate = {
  status?: HelpMessageStatus;
  admin_note?: string | null;
};

/* ──────────────────────────── reviews ──────────────────────────── */

/**
 * One review (0019; source and received_on from 0020; in_person, phone and
 * show_source from 0021): written on /reviews, or added by the admin from
 * WhatsApp, in person or a phone call. Service role only: RLS has no
 * policies, so no browser reads or writes it. See lib/reviews/actions.ts and
 * app/admin/reviews/actions.ts.
 */
type ReviewRow = {
  id: string;
  /** 1 to 40 characters. */
  name: string;
  /** 0 to 5; 0 is "No stars". */
  rating: number;
  /** Up to 100 words (counted by the action), 1 to 1200 characters. */
  body: string;
  is_pinned: boolean;
  pinned_at: string | null;
  is_hidden: boolean;
  /** An HMAC of the sender's address, for the daily limit. Never the address. Null when the admin added it. */
  ip_hash: string | null;
  created_at: string;
  /** 'website' (written on /reviews); 'whatsapp', 'in_person' or 'phone' (added by the admin). */
  source: "website" | "whatsapp" | "in_person" | "phone";
  /**
   * YYYY-MM-DD in India: the day an admin-added review was received, or the
   * day a website review was posted. Cards show its month and year; the
   * public list orders by it.
   */
  received_on: string | null;
  /**
   * 0021: whether the public card says where an admin-added review came from
   * ("Shared on WhatsApp"). Absent until 0021 has run: read it as
   * `show_source !== false`, so a missing column means on.
   */
  show_source: boolean;
};

type ReviewInsert = {
  id?: string;
  name: string;
  rating: number;
  body: string;
  is_pinned?: boolean;
  pinned_at?: string | null;
  is_hidden?: boolean;
  ip_hash?: string | null;
  created_at?: string;
  source?: "website" | "whatsapp" | "in_person" | "phone";
  received_on?: string | null;
  show_source?: boolean;
};

/** What the admin may change: pin and hide on any review; the rest only on one the admin added. */
type ReviewUpdate = {
  is_pinned?: boolean;
  pinned_at?: string | null;
  is_hidden?: boolean;
  name?: string;
  rating?: number;
  body?: string;
  received_on?: string | null;
  source?: "whatsapp" | "in_person" | "phone";
  show_source?: boolean;
};

/**
 * One design's place and tags in the /create gallery, and its background
 * music, as the admin set them in /admin/cards (0022, 0024). Service role only: RLS has no policies. See
 * lib/cards/read.ts and app/admin/cards/actions.ts.
 */
type TemplateSettingsRow = {
  /** The design's id in templates/registry.ts. */
  template_id: string;
  /** 1 first within its group (Premium, or its tradition); null is unranked. */
  rank: number | null;
  /** Ids from lib/cards/tags.ts: our_pick, new, royal, minimal, floral. */
  tags: string[];
  /** Hides the automatic Bestseller tag on this design. */
  hide_auto_tag: boolean;
  /**
   * Its background music, a track's id in lib/bgm.ts, or null for none (0024).
   * Not in a row read before 0024 has run: read it through cardSettingsFrom.
   */
  bgm_track_id?: string | null;
  updated_at: string;
};

type TemplateSettingsInsert = {
  template_id: string;
  rank?: number | null;
  tags?: string[];
  hide_auto_tag?: boolean;
  bgm_track_id?: string | null;
  updated_at?: string;
};

type TemplateSettingsUpdate = Partial<TemplateSettingsInsert>;

/* ────────────────────── The Database generic ────────────────────── */

/**
 * The shape supabase-js expects from `createClient<Database>()`.
 *
 * Written by hand to the subset actually in use. Every client in lib/supabase
 * is parameterised with it, so a query naming a column that does not exist
 * fails at tsc rather than at runtime.
 */
/*
  A `type`, not an `interface`, and that is load-bearing. postgrest-js checks
  this against Record<string, GenericTable> and friends; only an object *type
  alias* gets TypeScript's implicit index signature, so an interface fails the
  constraint and every query silently degrades to `never`.
*/
export type Database = {
  public: {
    Tables: {
      events: {
        Row: EventRow;
        Insert: EventInsert;
        Update: EventUpdate;
        /*
          Required by postgrest-js's GenericTable. Empty because nothing here
          traverses a foreign key in a select — a schema that omits it fails the
          constraint silently, and every query then degrades to `never`.
        */
        Relationships: [];
      };
      guests: {
        Row: GuestRow;
        Insert: GuestInsert;
        Update: GuestUpdate;
        Relationships: [];
      };
      payments: {
        Row: PaymentRow;
        Insert: PaymentInsert;
        Update: PaymentUpdate;
        Relationships: [];
      };
      coupons: {
        Row: CouponRow;
        Insert: CouponInsert;
        Update: CouponUpdate;
        Relationships: [];
      };
      translation_usage: {
        Row: TranslationUsageRow;
        Insert: TranslationUsageInsert;
        Update: TranslationUsageUpdate;
        Relationships: [];
      };
      help_messages: {
        Row: HelpMessageRow;
        Insert: HelpMessageInsert;
        Update: HelpMessageUpdate;
        Relationships: [];
      };
      reviews: {
        Row: ReviewRow;
        Insert: ReviewInsert;
        Update: ReviewUpdate;
        Relationships: [];
      };
      template_settings: {
        Row: TemplateSettingsRow;
        Insert: TemplateSettingsInsert;
        Update: TemplateSettingsUpdate;
        Relationships: [];
      };
      invite_links: {
        Row: InviteLinkRow;
        Insert: InviteLinkInsert;
        Update: InviteLinkUpdate;
        Relationships: [];
      };
      wishes: {
        Row: WishRow;
        Insert: WishInsert;
        Update: WishUpdate;
        Relationships: [];
      };
      wish_replies: {
        Row: WishReplyRow;
        Insert: WishReplyInsert;
        Update: WishReplyUpdate;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      /*
        True, and the reply marked emailed, when no reply to the same wish was
        emailed in the last 10 minutes (0028). Service role only.
      */
      claim_wish_reply_email: {
        Args: { p_reply_id: string };
        Returns: boolean;
      };
      /*
        The email addresses of the accounts asked about, for the admin's
        coupons list (0027). Service role only.
      */
      coupon_owner_emails: {
        Args: { p_user_ids: string[] };
        Returns: { user_id: string; email: string | null }[];
      };
      event_by_invite_code: {
        Args: { p_invite_code: string };
        Returns: EventByInviteCodeRow[];
      };
      event_exists: {
        Args: { p_event_id: string };
        Returns: boolean;
      };
      /*
        Whether an unpaid invitation exists for this code, and nothing else
        (0012). From 0012 event_by_invite_code returns an unpaid card only to
        its host, so this is how the page tells "not active yet" from "not
        found".
      */
      invite_is_pending: {
        Args: { p_invite_code: string };
        Returns: boolean;
      };
      /*
        The caller's own check-in token when the reply is accepted, null
        otherwise (0006) — one value, never a row, so the guest write path still
        cannot read the list it writes to. Before 0006 it returns void, which
        arrives as null and reads the same as "no pass".
      */
      submit_reply: {
        Args: {
          p_invite_code: string;
          p_name: string;
          p_phone: string;
          p_rsvp: string;
          p_accompanying_count: number;
          p_message: string;
        };
        Returns: string | null;
      };
      /*
        A reply through an extra link (0023): submit_reply's checks, and the
        row carries the link's id. The same one value back.
      */
      submit_link_reply: {
        Args: {
          p_link_code: string;
          p_name: string;
          p_phone: string;
          p_rsvp: string;
          p_accompanying_count: number;
          p_message: string;
        };
        Returns: string | null;
      };
      /*
        The stored card behind an extra link, with the link's code in place of
        the card's own, while the admin's switch is on (0023). Service role
        only: the hidden functions are taken out on the server.
      */
      event_by_link_code: {
        Args: { p_code: string };
        Returns: (EventByInviteCodeRow & { link_id: string; sub_event_ids: string[] })[];
      };
      /*
        Counts one use of a coupon, atomically, and answers whether it actually
        counted one (0010). False means the code was exhausted, expired or
        deactivated between the order being placed and the money arriving — see
        lib/db/applyPayment.ts, where that is logged and never allowed to refuse
        a payment that has already been captured.
      */
      redeem_coupon: {
        Args: { p_code: string };
        Returns: boolean;
      };
      /*
        Free activation (0014). Each writes the ₹0 payment row and marks the
        event paid in one transaction, and answers 'ok' or the reason it
        refused. Service role only. See lib/admin/complimentary.ts and
        lib/db/payments.ts for the reasons each can give.
      */
      grant_complimentary: {
        Args: {
          p_event_id: string;
          p_reason: string;
          p_granted_by: string;
          p_list_price: number;
        };
        Returns: string;
      };
      redeem_free_coupon: {
        Args: { p_event_id: string; p_code: string; p_list_price: number };
        Returns: string;
      };
      /*
        Paid orders per design since p_since, at least p_min_amount paise each,
        test accounts left out (0022). template_id is card_config's templateId,
        null for Classic.
      */
      template_sales: {
        Args: { p_since: string; p_min_amount: number; p_exclude_emails: string[] };
        Returns: { template_id: string | null; orders: number; last_paid_at: string }[];
      };
      /* The admin's search by invite code, event id or host email (0014). */
      admin_find_events: {
        Args: { p_query: string };
        Returns: {
          id: string;
          invite_code: string;
          is_paid: boolean;
          created_at: string;
          title: string | null;
          party_one: string | null;
          party_two: string | null;
          host_names: string | null;
          host_email: string | null;
        }[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

/* ──────────────────────── Converters ──────────────────────── */

/**
 * The app-side view of a stored event.
 *
 * What the invite page, the share image and the dashboard all read. Shaped to
 * the app's own types rather than the database's, so a column rename stops at
 * the converters below.
 */
export interface StoredEvent {
  id: string;
  inviteCode: string;
  config: CardConfig;
  draft: EventDraft;
  isPaid: boolean;
  /** Raw, exactly as stored. Resolved by getCoverAnimation at the point of use. */
  coverAnimation: string | null;
  /** False whenever the host has not explicitly asked for weather. */
  showWeather: boolean;
  /**
   * The venue's coordinates, or null when it could not be resolved.
   *
   * One object rather than two loose numbers, because a latitude without a
   * longitude is not half an answer, it is no answer, and the pair being
   * present or absent together is the only state the weather code can use.
   */
  coordinates: Coordinates | null;
  /** Raw, exactly as stored. Resolved by getWeatherTheme at the point of use. */
  weatherTheme: string | null;
  /** False unless the host has switched QR check-in on. */
  qrCheckinEnabled: boolean;
  /**
   * How far a paid invitation has been changed, for the lock and its limits
   * (0013; see lib/eventLock.ts). Zeros and nulls on a guest's read, which
   * does not carry them, and before 0013 is applied.
   */
  changes: {
    originalEndDate: string | null;
    dateChangeCount: number;
    nameChangeCount: number;
    editUnlockedUntil: string | null;
  };
}

/** An event as the index page needs it: the event plus its reply tally. */
export type HostEvent = StoredEvent & { replyCount: number };

/**
 * Adds any built-in section the stored running order has never heard of.
 *
 * card_config is a jsonb snapshot of the registry as it stood the day the host
 * saved, so every event written before a new section existed carries a list
 * without it — and would go on rendering the old card forever. Registering a
 * section would then ship a feature that only new events could ever show.
 *
 * A missing section is placed after the last section that precedes it in
 * DEFAULT_SECTION_ORDER, so it lands where the registry says it belongs even
 * on a card the host has reordered, and at the front when nothing precedes it.
 * Enabled, matching how a new event starts; a host who does not want it has
 * the same toggle they have for every other section.
 *
 * Only ever adds. A section the host switched off is `enabled: false` and
 * still present, so nothing here can turn it back on, and a custom section is
 * never touched.
 */
function withRegisteredSections(
  blocks: readonly CardBlock[],
): readonly CardBlock[] {
  const present = new Set(
    blocks
      .filter((block) => block.kind === "builtin")
      .map((block) => block.id),
  );

  const missing = DEFAULT_SECTION_ORDER.filter((id) => !present.has(id));

  if (missing.length === 0) {
    return blocks;
  }

  const next = [...blocks];

  for (const id of missing) {
    const rank = DEFAULT_SECTION_ORDER.indexOf(id);
    let at = 0;

    for (let i = next.length - 1; i >= 0; i -= 1) {
      const block = next[i];

      /* A section outside the default order (see lib/contacts.ts) is no landmark. */
      const blockRank =
        block.kind === "builtin" ? DEFAULT_SECTION_ORDER.indexOf(block.id) : -1;

      if (blockRank >= 0 && blockRank < rank) {
        at = i + 1;
        break;
      }
    }

    next.splice(at, 0, { kind: "builtin", id, enabled: true });
  }

  return next;
}

/**
 * Fills in draft fields that did not exist when the row was written.
 *
 * event_draft is a jsonb snapshot of EventDraft as it stood the day the host
 * saved, so every draft written before sub-events existed has no `subEvents`
 * key. TypeScript would go on believing it was an array, `.map` would be called
 * on undefined, and a card saved last month would throw in the middle of a
 * guest's render.
 *
 * Only `subEvents` needs this. The family fields are declared optional and
 * `undefined` is a shape their readers already handle, which is the difference
 * between a field that is missing and a field that is empty.
 */
function withDraftDefaults(draft: EventDraft): EventDraft {
  return Array.isArray(draft.subEvents) ? draft : { ...draft, subEvents: [] };
}

/**
 * Row to app shape.
 *
 * isPaid is taken from the column and written over whatever card_config carries.
 * The JSON copy exists because the renderer takes one CardConfig object, but the
 * column is what a payment writes to — so if the two ever disagree, the column
 * wins and a stale JSON value cannot hand out a free unwatermarked card.
 */
export function toStoredEvent(
  row: EventRow | EventByInviteCodeRow,
): StoredEvent {
  return {
    id: row.id,
    inviteCode: row.invite_code,
    config: {
      ...row.card_config,
      /*
        And the contact section, for a draft that has numbers and a card with
        nowhere to put them. Only ever adds; see withContactBlock.
      */
      blocks: withContactBlock(
        withRegisteredSections(row.card_config.blocks),
        row.event_draft,
      ),
      /*
        Both absent from every card saved before they existed, and both have
        a reading that keeps those cards exactly as they were: English, and
        taking replies. Resolved once here so nothing downstream of a stored
        event has to know a key can be missing.
      */
      language: cardLanguage(row.card_config.language),
      rsvpEnabled: rsvpEnabled(row.card_config.rsvpEnabled),
      isPaid: row.is_paid,
    },
    draft: withDraftDefaults(row.event_draft),
    isPaid: row.is_paid,
    /*
      `?? null` rather than a straight read. Until 0003 is applied the column is
      not in the row at all, and `undefined` would be a StoredEvent that does not
      match its own type. Both mean "no cover was ever chosen".
    */
    coverAnimation: row.cover_animation ?? null,
    /*
      `=== true`, not a truthiness test. Null is "never asked" and false is
      "asked and declined", and a card treats them identically: no weather.
    */
    showWeather: row.show_weather === true,
    coordinates:
      typeof row.latitude === "number" && typeof row.longitude === "number"
        ? { latitude: row.latitude, longitude: row.longitude }
        : null,
    weatherTheme: row.weather_theme ?? null,
    /*
      `=== true` rather than a straight read. Until 0005 is applied the host's
      row has no such key, and until 0006 the guest's read does not project it;
      either way a missing key has to mean off.
    */
    qrCheckinEnabled: row.qr_checkin_enabled === true,
    changes: {
      originalEndDate:
        "original_end_date" in row ? (row.original_end_date ?? null) : null,
      dateChangeCount:
        "date_change_count" in row ? (row.date_change_count ?? 0) : 0,
      nameChangeCount:
        "name_change_count" in row ? (row.name_change_count ?? 0) : 0,
      editUnlockedUntil:
        "edit_unlocked_until" in row ? (row.edit_unlocked_until ?? null) : null,
    },
  };
}

/**
 * App shape to an insert.
 *
 * The invite code is a parameter rather than a field on the draft because it is
 * minted server-side, once, by lib/inviteCode.ts — never derived from anything
 * the host typed.
 */
export function toEventInsert(
  hostId: string,
  inviteCode: string,
  config: CardConfig,
  draft: EventDraft,
  coverAnimation: CoverAnimationId,
  weather: {
    showWeather: boolean;
    themeId: WeatherThemeId;
    /** Null when the venue could not be geocoded, which is a card with no weather. */
    coordinates: Coordinates | null;
  },
  qrCheckinEnabled: boolean,
): EventInsert {
  return {
    host_id: hostId,
    invite_code: inviteCode,
    card_config: config,
    event_draft: draft,
    is_paid: config.isPaid,
    /*
      A CoverAnimationId on the way in, a plain string on the way out. The
      caller has already checked it against the union, so what reaches the
      column is one of the five the check constraint allows; what comes back
      is whatever the row happens to hold.
    */
    cover_animation: coverAnimation,
    show_weather: weather.showWeather,
    weather_theme: weather.themeId,
    /*
      Written whether or not the host switched weather on. The dashboard shows
      the forecast to the host either way — it is useful for their own planning
      even when guests never see it — so the coordinates are worth keeping the
      moment they are known.
    */
    latitude: weather.coordinates?.latitude ?? null,
    longitude: weather.coordinates?.longitude ?? null,
    qr_checkin_enabled: qrCheckinEnabled,
  };
}

/**
 * Guest row to the app's Guest.
 *
 * `message` crosses from null to undefined: the column is nullable because SQL
 * has no notion of an absent key, while Guest.message is optional because the
 * seeded rows never had one. Both mean "nothing to show", and GuestTable
 * already renders that as a dash.
 */
export function toGuest(row: GuestRow): Guest {
  return {
    id: row.id,
    name: row.name,
    /*
      Flattened to "" rather than carried as null, for the same reason message
      goes the other way: every reader of Guest.phone — the table, the CSV, the
      door's manual lookup — already has an "there is nothing here" branch for
      an empty string, and none of them wants a second one for null.
    */
    phone: row.phone ?? "",
    rsvp: row.rsvp,
    accompanyingCount: row.accompanying_count,
    message: row.message ?? undefined,
    respondedAt: row.responded_at,
    checkedIn: row.checked_in,
    checkedInAt: row.checked_in_at,
    /* Null before 0023 is applied too: every reply then came through the card's own link. */
    inviteLinkId: row.invite_link_id ?? null,
  };
}

/*
  There is no toGuestInsert. A reply is never inserted from the application:
  it goes through submit_reply() (0002, 0006, 0007), which normalises the phone,
  clamps the party size and upserts on (event_id, phone) with the definer's
  rights. See addOrUpdateReply in lib/db/guests.ts.
*/
