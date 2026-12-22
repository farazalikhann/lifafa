import type { ReactElement } from "react";
import Link from "next/link";
import { hostCardTitle } from "@/lib/cardTopImage";
import EventNotFound from "@/components/dashboard/EventNotFound";
import ExportCsvButton from "@/components/dashboard/ExportCsvButton";
import GuestTable from "@/components/dashboard/GuestTable";
import GuestsByLink from "@/components/dashboard/GuestsByLink";
import HeadcountSummary from "@/components/dashboard/HeadcountSummary";
import InviteLinksPanel from "@/components/dashboard/InviteLinksPanel";
import MetaPurchase from "@/components/dashboard/MetaPurchase";
import PaymentBanner from "@/components/dashboard/PaymentBanner";
import PersonalOfferBar from "@/components/offers/PersonalOfferBar";
import { currentPersonalBanner } from "@/lib/coupons/personal";
import { razorpayKeyId } from "@/lib/razorpay/keys";
import ReminderPanel from "@/components/dashboard/ReminderPanel";
import RepliesOffNotice from "@/components/dashboard/RepliesOffNotice";
import SavedNotice from "@/components/dashboard/SavedNotice";
import SeeYourCard from "@/components/dashboard/SeeYourCard";
import ShareBar from "@/components/dashboard/ShareBar";
import SignOutButton from "@/components/dashboard/SignOutButton";
import WeatherSummary from "@/components/dashboard/WeatherSummary";
import HelpLine from "@/components/legal/HelpLine";
import LegalFooter from "@/components/legal/LegalFooter";
import { formatWhen } from "@/lib/cardFormat";
import { CARD_LANGUAGES } from "@/lib/cardLanguage";
import { wordsWrittenIn } from "@/lib/cardTranslation";
import { recentRazorpayPayment } from "@/lib/db/confirmedPayment";
import { getEventById } from "@/lib/db/events";
import { isUnderReview } from "@/lib/db/paymentReview";
import { getGuestsForEvent } from "@/lib/db/guests";
import { getInviteLinks } from "@/lib/db/inviteLinks";
import { panelFunctions, panelLink } from "@/lib/inviteLinkView";
import { serverSiteOrigin } from "@/lib/serverSiteOrigin";
import { buildShareMessage, whatsappShareUrl } from "@/lib/shareMessage";
import { metaPixelEnabled } from "@/lib/metaPixel";
import { inviteUrl } from "@/lib/siteUrl";
import { geocodeVenue, getEventWeather } from "@/lib/weather";
import { getTemplate, templatePricePaise } from "@/templates/registry";
import type { CardLanguage } from "@/types/card";
import Logo from "@/components/Logo";
import HelpWidget from "@/components/help/HelpWidget";
import CardChecklist from "@/components/create/CardChecklist";
import { cardChecklist, checklistAnchor } from "@/lib/cardChecklist";
import { isEditLocked } from "@/lib/eventLock";
import type { StoredEvent } from "@/types/database";
import type { Guest } from "@/types/guest";
import type { InviteLink } from "@/lib/inviteLinks";

/** An event id as the database writes them; anything else is not read early. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/*
  How long this page waits for a venue lookup it has to make itself (a row
  whose coordinates are still being filled in after a save). Past it the
  page is drawn without the forecast rather than held for Open-Meteo.
*/
const GEOCODE_WAIT_MS = 1500;

/** The answer, or null if it has not come within `ms`. */
function withinMs<T>(work: Promise<T | null>, ms: number): Promise<T | null> {
  return Promise.race([
    work,
    new Promise<null>((resolve) => {
      setTimeout(() => resolve(null), ms);
    }),
  ]);
}

/** A reply, not a seeded row still waiting for one. */
function replied(guest: Guest): boolean {
  return guest.rsvp !== "pending";
}

/**
 * Everything the Invite links panel shows, worked out here on the server: each
 * link's address, the functions it shows, its replies, and its WhatsApp
 * message, which is built from the card as that link shows it, so a message
 * for the Walima guests says nothing of the Barat.
 */
function inviteLinksView(
  event: StoredEvent,
  links: readonly InviteLink[],
  guests: readonly Guest[],
  mainUrl: string,
  origin: string,
) {
  const { draft, config } = event;
  const language = config.language;
  const mainMessage =
    config.shareMessages?.[language]?.text ??
    buildShareMessage(draft, config, mainUrl, language);

  return {
    main: {
      url: mainUrl,
      replies: guests.filter((guest) => replied(guest) && guest.inviteLinkId == null).length,
      whatsappHref: whatsappShareUrl(mainMessage),
    },
    links: links.map((link) => ({
      ...panelLink(event, link, origin),
      replies: guests.filter((guest) => replied(guest) && guest.inviteLinkId === link.id).length,
    })),
    functions: panelFunctions(event),
  };
}

/**
 * One event's dashboard.
 *
 * A server component: the event and its guests are read here, and only the
 * filter state and the CSV build cross to the client. Every figure on the page
 * is derived from the guest list rather than stored.
 */

export default async function DashboardPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  /*
    Only `saved`, and only ever written by the editor on its way back here. See
    components/dashboard/SavedNotice.tsx for why the confirmation travels in the
    URL and how it takes itself back out of one.
  */
  searchParams: Promise<{ saved?: string }>;
}): Promise<ReactElement> {
  const { eventId } = await params;
  const { saved } = await searchParams;
  /*
    The event, its guests, whether a payment for it is being checked, and the
    site's address, all at once. The guest list and the review are read for
    the id in the address and only shown once the event read below has found
    the event this host's (the guest list is the host's own through RLS too).
  */
  const lookUp = UUID.test(eventId);
  const [eventResult, guestsEarly, reviewEarly, origin, linksEarly, personal] = await Promise.all([
    getEventById(eventId),
    lookUp ? getGuestsForEvent(eventId) : null,
    lookUp ? isUnderReview(eventId) : false,
    serverSiteOrigin(),
    /* Invite links per function: off, with nothing to show, unless an admin turned them on. */
    lookUp ? getInviteLinks(eventId) : null,
    /* The account's personal offer while it is on: its bar over the page (lib/coupons/personal.ts). */
    razorpayKeyId() !== null ? currentPersonalBanner() : null,
  ]);

  if (!eventResult.ok) {
    return <EventNotFound message={eventResult.error} />;
  }

  /*
    Null covers both "no such event" and "not yours" — events_select_own filters
    rather than refuses, so another host's id simply matches nothing. Telling
    the two apart would confirm the existence of an event to someone with no
    business knowing it.
  */
  if (eventResult.data === null) {
    return (
      <EventNotFound message="It may have been deleted, or it belongs to a different account." />
    );
  }

  const event = eventResult.data;
  const { draft } = event;
  /* The host's page, so the host's language, whatever the card is written in. */
  const when = formatWhen(draft.eventDate, draft.eventTime, "en");
  const ownTitle = hostCardTitle(event.config, draft.eventTitle);
  const title = ownTitle.length > 0 ? ownTitle : "Untitled invitation";
  /*
    One link, built once, shared by the share bar's field, its copy button and
    its WhatsApp message, and by the reminder message. Built here on the server
    and handed down, so the client components render the same string they
    hydrate with.
  */
  const url = inviteUrl(event.inviteCode, origin);

  /*
    Read whatever the host chose for their guests.

    show_weather governs the card, not this page: whether it will rain on the
    day is the host's problem regardless of what they decided to print on the
    invitation. Null when there is nothing to say, and the panel renders nothing
    on null.
  */
  /*
    The coordinates the row already has, or resolved here when it has none.

    The invite page must never do this — one link opened by three hundred
    guests would be three hundred lookups — but this page has exactly one
    reader. A row saved before its venue was filled in, or one whose lookup
    failed the first time, would otherwise show the host nothing here forever
    with no way to ask again; they would have to guess that re-saving the card
    is what fixes it. geocodeVenue's answer is cached for a month, so a host
    refreshing this page pays for the first look and not the rest.

    Nothing is written back from here. The next save is what stores it, and
    updateEvent now re-resolves a row that has none — this is the same repair
    made where a host can see the result of it.
  */
  const readWeather = async () => {
    const coordinates =
      event.coordinates ??
      (await withinMs(geocodeVenue(draft.venueName, draft.venueAddress), GEOCODE_WAIT_MS));

    return getEventWeather(coordinates, draft.eventDate);
  };

  /*
    The guest list and the weather together rather than one after the other.
    Neither reads the other, and the weather can wait up to four seconds on
    Open-Meteo per request — time the headcount a host came here for used to
    spend queued behind a forecast.
  */
  const [guestsResult, weather, underReview, confirmedPayment] = await Promise.all([
    guestsEarly ?? getGuestsForEvent(event.id),
    readWeather(),
    /*
      Whether a payment for it is being verified (lib/paymentReview.ts). Only
      an unpaid invitation can be, and the event was read above under the
      host's own session.
    */
    event.isPaid ? false : reviewEarly,
    /*
      The payment that published it, for the ads' Purchase, and only when
      there are ads to tell: lib/db/confirmedPayment.ts says which count.
    */
    event.isPaid && metaPixelEnabled() ? recentRazorpayPayment(event.id) : null,
  ]);
  const templateId = getTemplate(event.config.templateId).id;
  const checklist = cardChecklist(draft, event.config.occasionId);
  /* An event that is over cannot be edited (lib/eventLock.ts), so it is not asked to be completed. */
  const locked = isEditLocked({
    isPaid: event.isPaid,
    draft,
    editUnlockedUntil: event.changes.editUnlockedUntil,
  });
  const guests = guestsResult.ok ? guestsResult.data : [];
  /*
    The Invite links panel and the guest list's filter, only for an invitation
    an admin turned the feature on for. Everything else is the page as it was.
  */
  const linksState = linksEarly ?? (await getInviteLinks(event.id));
  const inviteLinks =
    linksState.ok && linksState.data.enabled
      ? inviteLinksView(event, linksState.data.links, guests, url, origin)
      : null;
  const filterByLink =
    inviteLinks !== null &&
    (inviteLinks.links.length > 0 || guests.some((guest) => guest.inviteLinkId != null));

  return (
    <div className="min-h-screen">
      {personal !== null ? (
        <PersonalOfferBar offer={personal} inner="mx-auto max-w-[1100px] px-5 py-1.5 sm:px-6 lg:px-8" />
      ) : null}
      <header className="sticky top-0 z-10 border-b border-[var(--lifafa-hairline)] bg-[var(--lifafa-ink)]/85 backdrop-blur">
        {/*
          Wraps rather than crushing four things onto one line.

          There are two groups here now — where you can go, and which event you
          are looking at — and on a phone they take a row each. That is the
          deliberate choice: nowrap would fit them both by shrinking the title
          block to nothing, and a truncated title is not a shorter title, it is
          a missing one.
        */}
        <div className="mx-auto flex max-w-[1100px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3 sm:px-6 lg:px-8">
          {/*
            The wordmark goes to the landing page and the link beside it goes to
            the list. It used to be one control doing both jobs silently — a
            wordmark is not a signpost, and a host who had saved a second card
            had no visible way from this page back to the first one. Now the way
            back is a link that says where it goes.
          */}
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--lifafa-marigold)]"
            >
              <Logo compact />
            </Link>

            <Link
              href="/dashboard"
              className="flex min-h-11 items-center rounded text-[0.8125rem] font-medium whitespace-nowrap text-[var(--lifafa-muted)] transition-colors duration-150 hover:text-[var(--lifafa-cream)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--lifafa-marigold)]"
            >
              {/* Decorative: the words already say which direction this goes. */}
              <span aria-hidden="true" className="mr-1.5">
                ←
              </span>
              All my invitations
            </Link>
          </div>

          {/*
            `ml-auto` so that when this wraps onto its own row it stays against
            the right edge. justify-between does nothing for a row holding one
            item, and a right-aligned title block sitting at the left would read
            as a mistake.
          */}
          <div className="ml-auto flex min-w-0 items-center gap-4">
            <div className="min-w-0 text-right">
              <p className="truncate text-[0.8125rem] font-medium text-[var(--lifafa-cream)] sm:text-sm">
                {title}
              </p>
              <p className="truncate text-xs text-[var(--lifafa-muted)]">
                {when ?? "Date not set yet"}
              </p>
            </div>
            {/*
              The way into the editor, and the first thing a host looks for
              when they spot a wrong date on this page. In the top bar rather
              than beside the share link, because it acts on the invitation as
              a whole and not on any one panel below.

              Filled marigold: it is the one control up here that changes
              something, and it sits before Sign out so that the destructive
              end of the bar stays at the edge.

              One word below sm, and the shorter label is not a compromise on
              this bar — it is what keeps the event's own name readable. At
              360px this row wraps under the wordmark with about 320px to share
              between the title, this and Sign out; "Edit invitation" would take
              enough of it to truncate the title to seven characters, and a host
              cannot tell two invitations apart by their first seven characters.
              Only one of the two is in the tree at any width, so a screen
              reader hears one label rather than both.
            */}
            <Link
              href={`/dashboard/${event.id}/edit`}
              className="flex min-h-11 shrink-0 items-center rounded-full bg-[var(--lifafa-marigold)] px-4 text-[0.8125rem] font-semibold whitespace-nowrap text-[var(--lifafa-ink)] transition-transform duration-150 hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lifafa-marigold)]"
            >
              <span className="sm:hidden">Edit</span>
              <span className="hidden sm:inline">Edit invitation</span>
            </Link>

            <SignOutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-[1100px] flex-col gap-8 px-5 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
        {/* The very top of an unpaid card's page: the card itself, before paying for it. */}
        {event.isPaid ? null : <SeeYourCard inviteUrl={url} />}

        {/*
          First thing on the page after an edit, and gone on the next visit.
          "details" is the editor saying the date or the venue moved, which is
          the one change the people already holding this date need to hear
          about — from the host, who is the only one who can tell them.
        */}
        {saved === undefined ? null : (
          <SavedNotice variant={saved === "details" ? "details" : "plain"} />
        )}

        {/* A failed guest read leaves the page standing and says so. */}
        {!guestsResult.ok ? (
          <p
            role="alert"
            className="rounded-2xl border border-[var(--lifafa-rose)]/40 bg-[var(--lifafa-rose)]/10 px-5 py-4 text-sm text-[var(--lifafa-cream)]"
          >
            {guestsResult.error}
          </p>
        ) : null}

        {/*
          Above the share bar, and that placement is the whole argument for it.

          The watermark is on the card a guest opens, so the moment a host is
          about to copy the link is the moment they need to know it is there.
          Renders nothing once the event is paid for.
        */}
        <PaymentBanner
          isPaid={event.isPaid}
          eventId={event.id}
          /* This invitation's own price: its template's. */
          pricePaise={templatePricePaise(event.config.templateId)}
          templateId={templateId}
          underReview={underReview}
        />

        {confirmedPayment === null ? null : (
          <MetaPurchase
            paymentId={confirmedPayment.paymentId}
            amountPaise={confirmedPayment.amountPaise}
            templateId={templateId}
          />
        )}

        {/*
          What the card still lacks, while it lacks something and can still be
          changed: each item a link to that field on the edit page.
        */}
        {checklist.some((item) => !item.done) && !locked ? (
          <CardChecklist
            items={checklist}
            hrefFor={(id) =>
              `/dashboard/${event.id}/edit?step=details#${checklistAnchor(id, draft, event.config.occasionId)}`
            }
            showAllHref={`/dashboard/${event.id}/edit?step=details`}
          />
        ) : null}

        <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
          <div className="min-w-0 flex-1">
            {/*
              The real link, built from the event's own code, in whichever of
              the card's languages the host picks. The count per language is
              what lets the bar say when a language has none of the host's own
              words yet.
            */}
            <ShareBar
              inviteUrl={url}
              language={event.config.language}
              wordsWritten={Object.fromEntries(
                CARD_LANGUAGES.map((option) => [
                  option.id,
                  wordsWrittenIn(draft, event.config.blocks, option.id),
                ]),
              )}
              editHref={`/dashboard/${event.id}/edit`}
              eventId={event.id}
              isPaid={event.isPaid}
              underReview={underReview}
              /*
                The WhatsApp message in every language, built here from the
                stored card so the sheet only holds text, and the host's own
                wording of any they rewrote.
              */
              defaultMessages={Object.fromEntries(
                CARD_LANGUAGES.map((option) => [
                  option.id,
                  buildShareMessage(draft, event.config, url, option.id),
                ]),
              ) as Record<CardLanguage, string>}
              savedMessages={event.config.shareMessages ?? {}}
            />
          </div>
          <div className="flex gap-2">
            <ExportCsvButton guests={guests} eventId={event.id} />
            {/*
              Only when the host switched QR check-in on. An event without it has
              no scanner to open, so there is nothing here to point at.
            */}
            {event.qrCheckinEnabled ? (
              <Link
                href={`/dashboard/${event.id}/checkin`}
                className="flex min-h-11 items-center justify-center rounded-xl border border-[var(--lifafa-hairline)] px-4 text-[0.8125rem] font-medium whitespace-nowrap text-[var(--lifafa-cream)] transition-colors duration-150 hover:border-[var(--lifafa-marigold)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lifafa-marigold)] sm:text-sm"
              >
                Check-in
              </Link>
            ) : null}
          </div>
        </div>

        {/* Turned on, and the links could not be read: said, like a failed guest read. */}
        {!linksState.ok ? (
          <p
            role="alert"
            className="rounded-2xl border border-[var(--lifafa-rose)]/40 bg-[var(--lifafa-rose)]/10 px-5 py-4 text-sm text-[var(--lifafa-cream)]"
          >
            {linksState.error}
          </p>
        ) : null}

        {inviteLinks === null ? null : (
          <InviteLinksPanel
            eventId={event.id}
            main={inviteLinks.main}
            links={inviteLinks.links}
            functions={inviteLinks.functions}
          />
        )}

        {/*
          Above the headcount, with the event's own details rather than with the
          guest list. It is a fact about the day, not a fact about who is coming.
        */}
        <WeatherSummary weather={weather} showWeather={event.showWeather} />

        {/*
          Directly over the headcount it explains. A host who switched the
          reply form off and forgot, then comes here wondering why nobody has
          replied, is owed the reason in the place they are looking — not a
          headcount of zero that reads like a card nobody opened.
        */}
        <RepliesOffNotice
          repliesOpen={event.config.rsvpEnabled}
          editHref={`/dashboard/${event.id}/edit`}
        />

        {filterByLink && inviteLinks !== null ? (
          /* The same two, for every link or for one; see GuestsByLink. */
          <GuestsByLink
            guests={guests}
            links={inviteLinks.links.map((link) => ({ id: link.id, label: link.label }))}
          />
        ) : (
          <>
            <HeadcountSummary guests={guests} />
            <GuestTable guests={guests} />
          </>
        )}

        {/*
          Under the table rather than over it. The host comes to this page for
          the headcount and the list; chasing the people missing from it is the
          next thing they do, not the first thing they read.
        */}
        <ReminderPanel
          guests={guests}
          eventTitle={title}
          when={when}
          inviteUrl={url}
        />

        <HelpLine className="text-center sm:text-left" />
      </main>

      <LegalFooter />
      {/*
        On a phone, room under the footer for the round Help and WhatsApp
        buttons stacked at the bottom right (their tops 144px up): the last of
        its links scrolls clear of them rather than ending underneath.
      */}
      <div aria-hidden="true" className="h-[calc(7.5rem+env(safe-area-inset-bottom))] sm:hidden" />
      <HelpWidget page="dashboard" eventId={event.id} />
    </div>
  );
}
