"use server";

import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { UPGRADE_AFTER_PAYMENT_MESSAGE } from "@/lib/templateUpgrade";
import { templatePricePaise } from "@/templates/registry";
import { generateInviteCode } from "@/lib/inviteCode";
import {
  dbFailure,
  dbSuccess,
  postgresError,
  type DbResult,
} from "@/lib/db/result";
import {
  DEFAULT_COVER_ANIMATION,
  isCoverAnimationId,
} from "@/lib/coverAnimations";
import {
  checkPaidEdit,
  isEditLocked,
  paidEditMessage,
  type PaidEditRefusal,
} from "@/lib/eventLock";
import { geocodeVenue } from "@/lib/weather";
import { deepEqual } from "@/lib/deepEqual";
import {
  DEFAULT_WEATHER_THEME,
  isWeatherThemeId,
} from "@/lib/weatherThemes";
import {
  toEventInsert,
  toStoredEvent,
  type HostEvent,
  type StoredEvent,
} from "@/types/database";
import { cardLanguage } from "@/lib/cardLanguage";
import type {
  CardConfig,
  CardLanguage,
  SavedShareMessage,
} from "@/types/card";
import type { EventInsert, EventUpdate } from "@/types/database";
import type { EventDraft } from "@/types/event";

/**
 * Every read and write of public.events.
 *
 * No component talks to Supabase directly. That is not tidiness: these calls go
 * through the server client, which carries the host's session cookie, which is
 * what makes auth.uid() resolve inside the RLS policies. A component reaching
 * for the browser client would be querying as a different role and silently
 * seeing a different set of rows.
 */

/** How many times a colliding invite code is worth re-rolling. */
const CODE_ATTEMPTS = 5;

/** Postgres unique-violation. Raised here by events_invite_code_key. */
const UNIQUE_VIOLATION = "23505";

/**
 * Every key a CardConfig has, which is every key the wizard writes or means to
 * leave off. Checked against the type both ways, so a key added to CardConfig
 * has to be added here before this builds.
 */
const CARD_CONFIG_KEYS = {
  templateId: true,
  editor: true,
  themeId: true,
  musicUrl: true,
  bgm: true,
  blocks: true,
  decorMotion: true,
  decorIntensity: true,
  butterflies: true,
  leaves: true,
  flying: true,
  nature: true,
  petals: true,
  petalFlower: true,
  occasionId: true,
  traditionId: true,
  language: true,
  rsvpEnabled: true,
  scratchTarget: true,
  coupleIllustration: true,
  invitedHeading: true,
  venueIllustration: true,
  scene: true,
  sceneTone: true,
  sceneMirror: true,
  royalTexture: true,
  royalTexturePattern: true,
  dateReveal: true,
  scratchFrame: true,
  divider: true,
  namesFrame: true,
  pdfDownload: true,
  borderStyle: true,
  style: true,
  ornamentConfig: true,
  isPaid: true,
  shareMessages: true,
  topImage: true,
  hostTitle: true,
  customCss: true,
  hideCredit: true,
  opening: true,
  hideClosingParents: true,
  closingFrom: true,
  firstFunctionName: true,
  topGreeting: true,
  storyPhotos: true,
  couplePhotos: true,
  linkMusic: true,
} as const satisfies Record<keyof CardConfig, true>;

/**
 * The keys of a stored card that no CardConfig has: written by some older
 * build, or by hand. Nothing in this build reads them, so nothing in it can
 * mean to remove them, and a save carries them across untouched.
 */
function unknownConfigKeys(config: CardConfig): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(config).filter(([key]) => !(key in CARD_CONFIG_KEYS)),
  );
}

/**
 * The two ways a write naming a column the database does not have comes back.
 *
 * Postgres raises 42703 itself; PostgREST answers PGRST204 when the column is
 * absent from the schema cache it validates writes against, which is what an
 * insert usually hits first.
 */
const UNDEFINED_COLUMN = "42703";
const SCHEMA_CACHE_MISS = "PGRST204";

/**
 * Columns a deploy can name before the migration that creates them is applied.
 *
 * An application deploy reaches production the moment it is pushed; a migration
 * waits for someone to paste it into the SQL editor. In between, an insert
 * names columns the table does not have, Postgres refuses the entire row, and
 * a host who has spent twenty minutes on a card is told to try again — forever,
 * because trying again sends exactly the same columns.
 *
 * So the card outlives the columns. Only these, only the two codes that mean
 * "no such column", and each one dropped individually, so nothing else is ever
 * retried into silence.
 */
const PENDING_COLUMNS = [
  "cover_animation",
  "show_weather",
  "latitude",
  "longitude",
  "weather_theme",
  "qr_checkin_enabled",
] as const;

type PendingColumn = (typeof PENDING_COLUMNS)[number];

/** Which pending column this failure is about, or null if it is about something else. */
function missingColumn(cause: unknown): PendingColumn | null {
  const pg = postgresError(cause);

  if (pg === null) {
    return null;
  }

  if (pg.code !== UNDEFINED_COLUMN && pg.code !== SCHEMA_CACHE_MISS) {
    return null;
  }

  return PENDING_COLUMNS.find((column) => pg.message.includes(column)) ?? null;
}

/** What createEvent answers: the row, a failure to show, or nobody signed in. */
export type CreateEventResult =
  | { ok: true; data: StoredEvent }
  | { ok: false; error: string; signedOut?: true };

/** How far back a save of the very same card returns the row already made. */
const DUPLICATE_WINDOW_MS = 10 * 60 * 1000;

/** A value as it comes back out of a jsonb column: undefined keys gone. */
function jsonCopy(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value)) as unknown;
}

/**
 * Geocodes the venue and writes the coordinates onto the event, after the
 * response has gone. The two coordinate columns and nothing else, and only
 * when the lookup found the place: a miss leaves the row as it is, a card with
 * no weather, which is what a miss always meant. Never throws.
 */
async function fillCoordinates(
  supabase: Awaited<ReturnType<typeof createClient>>,
  eventId: string,
  hostId: string,
  draft: EventDraft,
): Promise<void> {
  try {
    const coordinates = await geocodeVenue(draft.venueName, draft.venueAddress);

    if (coordinates === null) {
      return;
    }

    const { error } = await supabase
      .from("events")
      .update({ latitude: coordinates.latitude, longitude: coordinates.longitude })
      .eq("id", eventId)
      .eq("host_id", hostId);

    if (error !== null) {
      console.error("[db] fillCoordinates:", error);
    }
  } catch (cause: unknown) {
    console.error("[db] fillCoordinates:", cause);
  }
}

/** One insert, returning the row it wrote. Split out so the retry above reads. */
function insert(
  supabase: Awaited<ReturnType<typeof createClient>>,
  row: EventInsert,
) {
  return supabase.from("events").insert(row).select("*").single();
}

/**
 * Creates an event owned by the signed-in host.
 *
 * host_id comes from the session rather than from an argument. Passing it in
 * would make it a claim the caller could forge — and while events_insert_own
 * would refuse the row, refusing at the boundary is better than relying on the
 * database to catch a lie the application chose to repeat.
 *
 * NOBODY SIGNED IN is its own answer, `signedOut`, and the wizard sends the
 * host to sign in on it: the session is checked here, on the server, once,
 * rather than asked of the browser before this is called (a second trip to
 * Supabase before every save).
 *
 * THE SAME CARD TWICE is one invitation. A second press, or a save made again
 * after a page that never showed the first one, gets back the row this host
 * made in the last DUPLICATE_WINDOW_MS with the same draft and config.
 *
 * THE VENUE IS GEOCODED AFTER THE REPLY. The row is written without
 * coordinates and the host is answered; the lookup (one to three calls to
 * Open-Meteo) runs after the response (after() from next/server) and writes
 * the coordinates onto the row it finds. A lookup that finds nothing leaves a
 * card with no weather, as it always did.
 */
export async function createEvent(
  draft: EventDraft,
  cardConfig: CardConfig,
  coverAnimation: string,
  weather: { showWeather: boolean; themeId: string },
  qrCheckinEnabled: boolean,
): Promise<CreateEventResult> {
  const supabase = await createClient();

  /*
    Checked here rather than trusted from the caller. The editor's own state is
    typed to the union and cannot produce anything else, but this is a server
    action: its argument is whatever crossed the wire, and the column has a
    check constraint that would reject an unknown id as a database error the
    host cannot act on. An id nobody recognises falls back to the default,
    which is also what an older client that sends nothing at all would get.
  */
  const chosenCover = isCoverAnimationId(coverAnimation)
    ? coverAnimation
    : DEFAULT_COVER_ANIMATION;

  /* Same check, same reason: a server action's arguments are whatever arrived. */
  const chosenTheme = isWeatherThemeId(weather.themeId)
    ? weather.themeId
    : DEFAULT_WEATHER_THEME;
  const showWeather = weather.showWeather === true;
  const wantsQrCheckin = qrCheckinEnabled === true;

  /*
    A new invitation is unpaid, whatever the config that arrived says.

    toEventInsert writes is_paid from the config's own copy, and that copy is
    part of this action's argument — so a request edited on its way here could
    set it true and save a card with no watermark and no payment behind it. The
    payment path is the only thing entitled to say otherwise, and it has not
    run for a row that does not exist yet.
  */
  /* topImage, hostTitle, customCss, hideCredit, hideClosingParents, closingFrom, firstFunctionName, topGreeting, storyPhotos, couplePhotos and linkMusic are Lifafa's to set on a saved card, never a new one's. */
  const {
    topImage: _topImage,
    hostTitle: _hostTitle,
    customCss: _customCss,
    hideCredit: _hideCredit,
    hideClosingParents: _hideClosingParents,
    closingFrom: _closingFrom,
    firstFunctionName: _firstFunctionName,
    topGreeting: _topGreeting,
    storyPhotos: _storyPhotos,
    couplePhotos: _couplePhotos,
    linkMusic: _linkMusic,
    ...ownConfig
  } = cardConfig;
  /* `opening` is this server's to say, whatever arrived: a card made now opens the new way. */
  const unpaidConfig: CardConfig = { ...ownConfig, opening: 2, isPaid: false };

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError !== null || user === null) {
    /* Not logged as a failure: a signed-out press is the ordinary way to sign in. */
    return { ok: false, signedOut: true, error: "You need to be signed in to save an event." };
  }

  /*
    The same card, saved by this host a moment ago: that row, not a second
    one. Compared as the insert would write them (toEventInsert), so a
    difference the row would not keep is not a difference here either. A
    failed read is no reason to refuse the save; it inserts as before.
  */
  const probe = toEventInsert(
    user.id,
    "",
    unpaidConfig,
    draft,
    chosenCover,
    { showWeather, themeId: chosenTheme, coordinates: null },
    wantsQrCheckin,
  );
  const since = new Date(Date.now() - DUPLICATE_WINDOW_MS).toISOString();
  const { data: recent, error: recentError } = await supabase
    .from("events")
    .select("*")
    .eq("host_id", user.id)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(5);

  if (recentError !== null) {
    console.error("[db] createEvent/recent:", recentError);
  }

  const same = (recent ?? []).find(
    (row) =>
      deepEqual(row.event_draft, jsonCopy(probe.event_draft)) &&
      deepEqual(row.card_config, jsonCopy(probe.card_config)),
  );

  if (same !== undefined) {
    return dbSuccess(toStoredEvent(same));
  }

  /*
    Retried rather than trusted first time. Eight characters over a 31 symbol
    alphabet makes a collision vanishingly unlikely, but "unlikely" is not
    "impossible" and the unique constraint is what actually decides. Re-rolling
    on 23505 is cheaper than reasoning about the odds.
  */
  for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt += 1) {
    const inviteCode = generateInviteCode();

    const row = toEventInsert(
      user.id,
      inviteCode,
      unpaidConfig,
      draft,
      chosenCover,
      /* Filled in after the reply; see the head of this function. */
      { showWeather, themeId: chosenTheme, coordinates: null },
      wantsQrCheckin,
    );

    /*
      Each refused column is dropped and the row is sent again. The choice it
      carried is lost — the card opens with no cover, or shows no weather — and
      the card itself still saves, which is the trade worth making. Bounded by
      the list, so this cannot spin.
    */
    const attempt: EventInsert = { ...row };
    let attemptResult = await insert(supabase, attempt);

    for (let dropped = 0; dropped < PENDING_COLUMNS.length; dropped += 1) {
      const column = missingColumn(attemptResult.error);

      if (column === null) {
        break;
      }

      console.error(
        `[db] createEvent/insert: events.${column} does not exist. Apply the outstanding migrations in supabase/migrations. Saving this card without it.`,
      );

      delete attempt[column];
      attemptResult = await insert(supabase, attempt);
    }

    const { data, error } = attemptResult;

    if (error === null && data !== null) {
      const eventId = data.id;
      after(() => fillCoordinates(supabase, eventId, user.id, draft));
      return dbSuccess(toStoredEvent(data));
    }

    if (error?.code === UNIQUE_VIOLATION) {
      continue;
    }

    return dbFailure(
      "createEvent/insert",
      error,
      "Could not save your event, please try again.",
    );
  }

  return dbFailure(
    "createEvent/codeCollision",
    `no free invite code in ${CODE_ATTEMPTS} attempts`,
    "Could not save your event, please try again.",
  );
}

/**
 * Wakes the function that saves a card, before the host presses Save.
 *
 * A server action runs in the function of the page it is called from, so
 * this, called from /create, is answered by the same function createEvent
 * will be, and opens the same connection to Supabase (getUser asks it). A
 * save in production took 0.9 to 2 seconds on the server, and 11 and 15
 * seconds twice (Clarity's save_create_ms, 11 to 13 Nov): a function and a
 * connection started cold. The wizard calls this while a signed-in host is
 * on the editor (components/wizard/Wizard.tsx), so the save finds them warm.
 *
 * Reads nothing of the host's and writes nothing; answers only whether the
 * session it was sent with is a signed-in one.
 */
export async function warmSave(): Promise<boolean> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return user !== null;
}

/*
  The guest-facing read by invite code lives in lib/db/inviteEvent.ts, not here:
  every export of this "use server" file is an endpoint a browser can call, and
  that read hands back any card, paid or not.
*/

/**
 * The signed-in host's events, newest first, each with how many people have
 * replied.
 *
 * The count comes from a second query rather than an embedded aggregate,
 * because RLS already scopes it exactly right: guests_select_host means a plain
 * `select event_id from guests` returns rows for this host's events and nobody
 * else's, so tallying them here needs no filter and cannot over-count.
 */
export async function getEventsForHost(): Promise<DbResult<HostEvent[]>> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("events")
    .select("*")
    .order("created_at", { ascending: false });

  if (error !== null) {
    return dbFailure(
      "getEventsForHost",
      error,
      "Could not load your events, please try again.",
    );
  }

  const { data: replies, error: replyError } = await supabase
    .from("guests")
    .select("event_id");

  if (replyError !== null) {
    return dbFailure(
      "getEventsForHost/counts",
      replyError,
      "Could not load your events, please try again.",
    );
  }

  const counts = new Map<string, number>();
  for (const row of replies ?? []) {
    counts.set(row.event_id, (counts.get(row.event_id) ?? 0) + 1);
  }

  return dbSuccess(
    (data ?? []).map((row) => ({
      ...toStoredEvent(row),
      replyCount: counts.get(row.id) ?? 0,
    })),
  );
}

/**
 * How many events the signed-in host has, and nothing else about them.
 *
 * ONE REQUEST, NO ROWS. `head: true` with an exact count asks PostgREST for the
 * Content-Range header and no body at all, so a host with forty invitations
 * pays for a tally rather than for forty rows they were not going to be shown.
 * The `select("id")` names the cheapest column there is; with `head: true` it
 * is never actually projected.
 *
 * Host-scoped by events_select_own rather than by a host_id filter written
 * here, exactly as getEventsForHost is — which also means an anonymous caller
 * gets 0 rather than an error. That matters: this is a server action, and the
 * notice on /create calls it from a page anyone may open.
 *
 * NOT A LIMIT. Nothing in the app refuses a host a further invitation because
 * of this number. It exists so /create can say what already exists and the
 * dashboard can say how much there is; a host may keep as many drafts as they
 * like and pays per invitation, not per account.
 */
export async function countEventsForHost(): Promise<DbResult<number>> {
  const supabase = await createClient();

  const { count, error } = await supabase
    .from("events")
    .select("id", { count: "exact", head: true });

  if (error !== null) {
    return dbFailure(
      "countEventsForHost",
      error,
      "Could not count your invitations, please try again.",
    );
  }

  /* Null when PostgREST returns no range header at all; no rows is 0 either way. */
  return dbSuccess(count ?? 0);
}

/**
 * One event by id, for the host's dashboard.
 *
 * Host-scoped by events_select_own rather than by a host_id filter written
 * here. Someone else's id therefore returns null — indistinguishable from a
 * deleted one, which is the right amount to tell a stranger.
 */
export async function getEventById(
  id: string,
): Promise<DbResult<StoredEvent | null>> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("events")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error !== null) {
    return dbFailure(
      "getEventById",
      error,
      "Could not load this event, please try again.",
    );
  }

  return dbSuccess(data === null ? null : toStoredEvent(data));
}

/**
 * The only columns an edit may write.
 *
 * A type rather than a comment, so the list below is checked rather than
 * remembered. Every column of public.events that is missing from this Pick is
 * missing on purpose; see the note on updateEvent.
 */
type EventContentUpdate = Pick<
  EventUpdate,
  | "card_config"
  | "event_draft"
  | "cover_animation"
  | "show_weather"
  | "weather_theme"
  | "latitude"
  | "longitude"
  | "qr_checkin_enabled"
>;

/** One update, returning the row it wrote. Split out so the retry below reads. */
function update(
  supabase: Awaited<ReturnType<typeof createClient>>,
  id: string,
  hostId: string,
  row: EventContentUpdate,
) {
  return supabase
    .from("events")
    .update(row)
    /*
      HOST SCOPED TWICE, AND BOTH ARE MEANT.

      events_update_own already refuses a row belonging to anybody else, so this
      filter changes no outcome — it changes what the application is *asking
      for*. A write that names only an id is a write that would take another
      host's row if the policy were ever dropped, loosened or applied to a new
      role; a write that names the host as well is one that cannot, and the
      policy becomes the second lock rather than the only one.
    */
    .eq("id", id)
    .eq("host_id", hostId)
    .select("*")
    .single();
}

/**
 * Saves a host's edits to an invitation they own.
 *
 * WHAT MAY BE WRITTEN is the card and nothing else: card_config, event_draft,
 * and the columns that hold the choices which never fitted inside card_config
 * — the cover animation, the two weather choices, the venue's coordinates and
 * the check-in switch. The object handed to Postgres is built here, field by
 * field, from a patch that has nowhere to put anything else.
 *
 * WHAT MAY NEVER BE WRITTEN, and why:
 *
 * invite_code. THE LINK IS ALREADY OUT. A host has put that code in a WhatsApp
 * group, printed it on a paper card, sent it to three hundred people. Rolling
 * it would break every one of those at once, silently, and there is no version
 * of "fixed a typo in the venue" that should be able to do that. It is not
 * editable in the UI, it is not a field on the patch, and it is not in
 * EventContentUpdate — so there is no expression in this function that could
 * name it even by accident.
 *
 * host_id. Ownership is not a thing an owner may hand over from an editor.
 *
 * is_paid and payment_id. These belong to the payment path, which is the only
 * thing entitled to say an invitation has been paid for. A card's own JSON
 * carries an isPaid copy for the renderer, and toStoredEvent lets the column
 * win over it on the way out for exactly this reason: an editor cannot make a
 * card free of its watermark by claiming it in a config.
 *
 * updated_at is left alone: the trigger owns it.
 */
export async function updateEvent(
  id: string,
  patch: {
    draft: EventDraft;
    cardConfig: CardConfig;
    coverAnimation: string;
    weather: { showWeather: boolean; themeId: string };
    qrCheckinEnabled: boolean;
  },
): Promise<DbResult<StoredEvent>> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError !== null || user === null) {
    return dbFailure(
      "updateEvent/auth",
      authError,
      "You need to be signed in to change an event.",
    );
  }

  /*
    Checked here rather than trusted from the caller, exactly as createEvent
    checks them: this is a server action, so its arguments are whatever crossed
    the wire, and both columns carry check constraints that would turn an
    unknown id into a database error the host cannot act on.
  */
  const chosenCover = isCoverAnimationId(patch.coverAnimation)
    ? patch.coverAnimation
    : DEFAULT_COVER_ANIMATION;
  const chosenTheme = isWeatherThemeId(patch.weather.themeId)
    ? patch.weather.themeId
    : DEFAULT_WEATHER_THEME;

  /*
    The row as it stands, read before it is written.

    Two things need it. The venue is one: geocoding is the one slow call in this
    path, and re-running it on every save would spend a network round trip to
    learn that the hall did not move. The other is the answer to "is this yours"
    — events_select_own filters rather than refuses, so a missing row here means
    the event was deleted or belongs to somebody else, and both deserve the same
    uninformative reply.
  */
  const { data: existing, error: readError } = await supabase
    .from("events")
    /* The whole row: the lock and its change counts come with it (0013). */
    .select("*")
    .eq("id", id)
    .eq("host_id", user.id)
    .maybeSingle();

  if (readError !== null) {
    return dbFailure(
      "updateEvent/read",
      readError,
      "Could not save your changes, please try again.",
    );
  }

  if (existing === null) {
    return dbFailure(
      "updateEvent/notFound",
      `event ${id} is not available to host ${user.id}`,
      "Could not find that invitation. It may have been deleted, or it belongs to a different account.",
    );
  }

  /*
    A PAID INVITATION'S LOCK AND LIMITS (lib/eventLock.ts), asked here so the
    host is told which rule stopped the save. The database's trigger (0013)
    asks the same questions again and does the counting, so a request that
    comes round this action is held to them too.
  */
  if (existing.is_paid) {
    const current = toStoredEvent(existing);

    if (
      isEditLocked({
        isPaid: true,
        draft: current.draft,
        editUnlockedUntil: current.changes.editUnlockedUntil,
      })
    ) {
      return dbFailure(
        "updateEvent/ended",
        `event ${id} has ended`,
        paidEditMessage("event_ended"),
      );
    }

    const refusal = checkPaidEdit(current.draft, patch.draft, current.changes);

    if (refusal !== null) {
      return dbFailure(
        `updateEvent/${refusal}`,
        `event ${id}: ${refusal}`,
        paidEditMessage(refusal),
      );
    }
  }

  /*
    A PAID INVITATION MAY NOT MOVE TO A DEARER TEMPLATE. What was paid for was
    a card on the template it had then; one at the same price or less is a
    change of look, and one that costs more is an upgrade nobody has paid for.
    Asked of the two template ids, the stored one and the one in this save,
    through the same table of prices an order is made from.
  */
  if (
    existing.is_paid &&
    templatePricePaise(patch.cardConfig.templateId) >
      templatePricePaise(existing.card_config.templateId)
  ) {
    return dbFailure(
      "updateEvent/upgrade",
      `event ${id}: paid on ${String(existing.card_config.templateId ?? "classic")}, asked for ${String(patch.cardConfig.templateId ?? "classic")}`,
      UPGRADE_AFTER_PAYMENT_MESSAGE,
    );
  }

  const venueMoved =
    existing.event_draft.venueName !== patch.draft.venueName ||
    existing.event_draft.venueAddress !== patch.draft.venueAddress;

  /*
    What the row already knows about where this is, or null if it never
    resolved. A latitude without a longitude is not half an answer, so the pair
    is kept or dropped together.
  */
  const storedCoordinates =
    existing.latitude !== null && existing.longitude !== null
      ? { latitude: existing.latitude, longitude: existing.longitude }
      : null;

  /*
    Re-resolved when the host changed where it is — and also when the row has
    no coordinates at all, which is the case this used to strand.

    Keeping "the null it already had" meant one failed lookup was permanent: an
    event whose venue Open-Meteo did not recognise the first time, or one saved
    before there was a venue to geocode, could never show weather again no
    matter what the host did, because every later save took the null branch. A
    host who then switched weather on watched nothing happen and had no way to
    tell why. Retrying while there is nothing to lose costs one request on a
    save that was already writing a row.

    A failed lookup still writes null — a card with no weather rather than a
    refused save, the same trade createEvent makes.

    Not waited for. The row is written without them (a moved venue's old
    coordinates would be the wrong place) and the lookup runs after the reply,
    as in createEvent (fillCoordinates), writing the two coordinate columns
    and nothing else.
  */
  const lookUpVenue = venueMoved || storedCoordinates === null;
  const coordinates = lookUpVenue ? null : storedCoordinates;

  const row: EventContentUpdate = {
    /*
      The JSON's isPaid copy is set from the column rather than taken from the
      wire. toStoredEvent already lets the column win on the way out, so this
      changes nothing a guest sees; it keeps a stored config from contradicting
      its own row because a request claimed a payment that never happened.
    */
    card_config: {
      /* Under the save, so nothing of the host's can be overwritten by them. */
      ...unknownConfigKeys(existing.card_config),
      ...patch.cardConfig,
      /*
        The editor never holds the host's WhatsApp wording (it builds its
        config from its own controls), so the stored one is carried across
        rather than lost on every save. See saveShareMessage.
      */
      shareMessages: existing.card_config.shareMessages,
      /* Lifafa's, set per card and never the editor's: kept as stored. */
      topImage: existing.card_config.topImage,
      hostTitle: existing.card_config.hostTitle,
      customCss: existing.card_config.customCss,
      hideCredit: existing.card_config.hideCredit,
      opening: existing.card_config.opening,
      hideClosingParents: existing.card_config.hideClosingParents,
      closingFrom: existing.card_config.closingFrom,
      firstFunctionName: existing.card_config.firstFunctionName,
      topGreeting: existing.card_config.topGreeting,
      storyPhotos: existing.card_config.storyPhotos,
      couplePhotos: existing.card_config.couplePhotos,
      linkMusic: existing.card_config.linkMusic,
      isPaid: existing.is_paid,
    },
    event_draft: patch.draft,
    cover_animation: chosenCover,
    show_weather: patch.weather.showWeather === true,
    weather_theme: chosenTheme,
    latitude: coordinates?.latitude ?? null,
    longitude: coordinates?.longitude ?? null,
    /* Same trust rule as createEvent: a boolean from the wire is only true if it says so. */
    qr_checkin_enabled: patch.qrCheckinEnabled === true,
  };

  /*
    Each refused column is dropped and the row is sent again, for the reason
    spelled out over PENDING_COLUMNS: an application deploy can name a column
    before the migration that creates it has been applied. The choice it carried
    is lost — the card keeps the cover it had, or shows no weather — and the
    host's edit still saves, which is the trade worth making. Bounded by the
    list, so this cannot spin.
  */
  const attempt: EventContentUpdate = { ...row };
  let attemptResult = await update(supabase, id, user.id, attempt);

  for (let dropped = 0; dropped < PENDING_COLUMNS.length; dropped += 1) {
    const column = missingColumn(attemptResult.error);

    if (column === null) {
      break;
    }

    console.error(
      `[db] updateEvent/update: events.${column} does not exist. Apply the outstanding migrations in supabase/migrations. Saving these changes without it.`,
    );

    delete attempt[column];
    attemptResult = await update(supabase, id, user.id, attempt);
  }

  const { data, error } = attemptResult;

  /* The database's refusal (0013), which names the rule it applied. */
  if (error?.code === "PT403") {
    const rule = error.message as PaidEditRefusal | "event_ended";
    const known = ["event_ended", "date_required", "date_limit", "name_limit"];

    return dbFailure(
      "updateEvent/refused",
      error,
      known.includes(rule)
        ? paidEditMessage(rule)
        : "Could not save your changes, please try again.",
    );
  }

  if (error !== null || data === null) {
    return dbFailure(
      "updateEvent",
      error,
      "Could not save your changes, please try again.",
    );
  }

  if (lookUpVenue) {
    after(() => fillCoordinates(supabase, id, user.id, patch.draft));
  }

  return dbSuccess(toStoredEvent(data));
}

/** Far longer than any message a host would send, and short enough to store. */
const MAX_SHARE_MESSAGE_LENGTH = 4000;

/**
 * Keeps the host's own wording of the WhatsApp message for one language, or
 * forgets it (null) so the message built from the card is sent again.
 *
 * Only card_config.shareMessages changes. The draft is written back exactly
 * as it was read, so the paid-edit trigger (0013) counts nothing: rewording a
 * chat message is not a change of date or names. An ended, locked invitation
 * refuses the write like any other, which is the right answer for a card
 * nobody should be sending any more.
 */
export async function saveShareMessage(
  eventId: string,
  language: CardLanguage,
  message: SavedShareMessage | null,
): Promise<DbResult<null>> {
  /* Checked here, not trusted: a server action's arguments are whatever crossed the wire. */
  if (cardLanguage(language) !== language) {
    return dbFailure(
      "saveShareMessage/language",
      `unknown language ${String(language)}`,
      "Could not save your message, please try again.",
    );
  }

  if (
    message !== null &&
    (typeof message.text !== "string" ||
      typeof message.basedOn !== "string" ||
      message.text.length > MAX_SHARE_MESSAGE_LENGTH ||
      message.basedOn.length > MAX_SHARE_MESSAGE_LENGTH)
  ) {
    return dbFailure(
      "saveShareMessage/shape",
      "message is not a pair of strings within the limit",
      "This message is too long to save. Please shorten it.",
    );
  }

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError !== null || user === null) {
    return dbFailure(
      "saveShareMessage/auth",
      authError,
      "You need to be signed in to save this message.",
    );
  }

  const { data: existing, error: readError } = await supabase
    .from("events")
    .select("card_config")
    .eq("id", eventId)
    .eq("host_id", user.id)
    .maybeSingle();

  if (readError !== null || existing === null) {
    return dbFailure(
      "saveShareMessage/read",
      readError ?? `event ${eventId} is not available to host ${user.id}`,
      "Could not save your message, please try again.",
    );
  }

  const messages = { ...existing.card_config.shareMessages };

  if (message === null) {
    delete messages[language];
  } else {
    messages[language] = { text: message.text, basedOn: message.basedOn };
  }

  const { error } = await supabase
    .from("events")
    .update({
      card_config: {
        ...existing.card_config,
        shareMessages:
          Object.keys(messages).length === 0 ? undefined : messages,
      },
    })
    .eq("id", eventId)
    .eq("host_id", user.id);

  if (error !== null) {
    return dbFailure(
      "saveShareMessage",
      error,
      "Could not save your message, please try again.",
    );
  }

  return dbSuccess(null);
}

/**
 * Deletes an invitation the signed-in host owns, and everything hanging off it.
 *
 * THE GUEST LIST GOES WITH IT. guests.event_id is `on delete cascade`, so this
 * one statement also destroys every reply, every headcount and every check-in
 * recorded against the event. That is the intended meaning of the word delete
 * here — an invitation whose replies outlived it would be a row nothing in the
 * app can reach — but it is why the control that calls this asks first, and why
 * the dialog says how many replies are about to go.
 *
 * THE LINK DIES TOO. Any guest who opens the shared /i/<code> afterwards meets
 * the not-found card rather than the invitation, and the code is freed for a
 * future roll. There is no undo. A host who wants an invitation to stop taking
 * replies without losing what it has collected wants something this is not.
 *
 * HOST SCOPED TWICE, for the reason spelled out over `update`: events_delete_own
 * already refuses another host's row, and naming host_id here means the
 * statement the application sends could not take one even if that policy were
 * dropped. RLS filters rather than refuses, so a row belonging to someone else
 * simply matches nothing — which is why the delete asks for the id back rather
 * than trusting the absence of an error.
 */
export async function deleteEvent(id: string): Promise<DbResult<null>> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError !== null || user === null) {
    return dbFailure(
      "deleteEvent/auth",
      authError,
      "You need to be signed in to delete an invitation.",
    );
  }

  /*
    `select("id")` is what turns a silent no-op into an answer. A delete that
    matches no rows is a perfectly successful statement as far as Postgres is
    concerned; without asking for the deleted rows back, an event that was
    already gone — or never this host's — would report the same cheerful success
    as one that was actually removed, and the list would redraw still holding it.
  */
  const { data, error } = await supabase
    .from("events")
    .delete()
    .eq("id", id)
    .eq("host_id", user.id)
    .select("id");

  if (error !== null) {
    return dbFailure(
      "deleteEvent",
      error,
      "Could not delete this invitation, please try again.",
    );
  }

  if ((data ?? []).length === 0) {
    return dbFailure(
      "deleteEvent/notFound",
      `event ${id} is not available to host ${user.id}`,
      "Could not find that invitation. It may already have been deleted.",
    );
  }

  return dbSuccess(null);
}

/**
 * Whether the signed-in visitor is this event's host.
 *
 * WHAT IT IS FOR. The invite page has to tell two visitors apart on an unpaid
 * invitation: a guest, who gets the "not published yet" screen, and the host
 * themselves, who must still be able to open their own card and check it. See
 * the gate in app/i/[inviteCode]/page.tsx.
 *
 * WHY IT IS A SEPARATE QUERY rather than a column on the guest read. The guest
 * read is event_by_invite_code(), a SECURITY DEFINER function whose whole point
 * is that it projects the guest-facing columns and NOT host_id (see 0001). Any
 * answer it gave about ownership would mean handing a host's user id to every
 * anonymous visitor holding a link. So the question is asked separately, under
 * the visitor's own session, where RLS answers it.
 *
 * RLS IS THE CHECK. events_select_own returns no row to anyone who is not the
 * host, so a visitor who is signed in as a different host gets false for the
 * same reason an anonymous one does. Nothing here compares ids by hand.
 *
 * FALSE FOR EVERY FAILURE, including a database error. This decides whether to
 * show a card that has not been paid for, so the safe answer when the question
 * cannot be answered is "no". A host meeting a false negative sees their own
 * gate screen and can still reach the card through the editor; the opposite
 * mistake publishes an invitation nobody paid for.
 *
 * NO QUERY AT ALL for a visitor with no session, which is almost every guest:
 * getUser() answers from the cookie and the round trip is skipped entirely.
 */
export async function isEventHost(eventId: string): Promise<boolean> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user === null) {
    return false;
  }

  const { data, error } = await supabase
    .from("events")
    .select("id")
    .eq("id", eventId)
    .eq("host_id", user.id)
    .maybeSingle();

  if (error !== null) {
    console.error("[db] isEventHost:", error);
    return false;
  }

  return data !== null;
}
