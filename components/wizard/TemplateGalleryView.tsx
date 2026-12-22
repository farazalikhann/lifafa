import type { ReactElement, Ref } from "react";
import Image from "next/image";
import { preload } from "react-dom";
import PendingLabel, { PendingOverlay } from "@/components/network/PendingLabel";
import GalleryPhone from "@/components/wizard/GalleryPhone";
import { inArrangedOrder, type GalleryShown } from "@/lib/cards/arrange";
import { COLLECTION_CHIPS, type CollectionFilter } from "@/lib/galleryCollection";
import { getPalette } from "@/lib/palettes";
import { formatPrice } from "@/lib/pricing";
import { templateDemoPath } from "@/lib/templateSamples";
import { UPGRADE_AFTER_PAYMENT_MESSAGE } from "@/lib/templateUpgrade";
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  categoriesOf,
  listedTemplates,
} from "@/templates/registry";
import type { TemplateConfig } from "@/templates/types";
import type { TraditionId } from "@/types/occasion";

/** Which pictures are drawn and how the first row's are asked for; see TemplateGalleryView. */
export type FirstRow = "priority" | "shell";

/** The first collection's first cards are the first row on a phone, two to a row. */
const FIRST_ROW = 2;

/** Which tradition's chip is pressed, or All. */
export type GalleryFilter = TraditionId | "all";

const CHIP =
  "min-h-11 shrink-0 rounded-full border px-4 text-[0.8125rem] font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lifafa-marigold)]";
const CARD_BUTTON =
  "flex min-h-11 w-full items-center justify-center rounded-full px-3 text-[0.8125rem] font-semibold whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lifafa-marigold)]";
const SECTION_HEADING =
  "font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--lifafa-cream)]";
const GRID = "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4";
/**
 * Characters past which a tag is long: a tradition's bestseller ("Christian
 * bestseller", 20), never Bestseller or a tag the owner sets. Long ones are
 * set a little tighter so they stay on one line in a 360px phone's panel.
 */
const LONG_TAG = 12;

/*
  How wide a card's picture is drawn, for the image service to pick a file.
  The picture is the screen of the phone in the card's panel (GalleryPhone):
  the panel is the card less 7px a side, the phone 60 percent of it, and its
  screen 89 percent of the phone, so the screen is 0.534 of (card - 14px).
  The card is two columns in the page's 16px gutters on a phone; three from
  640px; three in the left column of the two at lg; and at most 192px once
  the page stops growing. The phone is the one that matters: the screen is
  about 85px across on a 390px screen, so 255 pixels at 3x, and the 256px
  file is the one sent, where the whole card's picture asked for 640.
*/
const PREVIEW_SIZES =
  "(min-width: 1280px) 95px, (min-width: 1024px) calc(10.1vw - 34px), (min-width: 640px) calc(17.6vw - 30px), calc(26.7vw - 19px)";

/** The paper panel each design stands in: an arch, pillars and a carved band (600x953). */
const FRAME = "/decor/paper/frame-jharokha.webp";

/**
 * One row of chips that scrolls sideways inside itself, bled to the screen's
 * edges so a chip half off the right says there are more.
 */
function ChipRow<T extends string>({
  label,
  chips,
  pressed,
  onPress,
  rowRef,
}: {
  label: string;
  chips: readonly { id: T; label: string }[];
  pressed: T;
  onPress?: (id: T) => void;
  rowRef?: Ref<HTMLDivElement>;
}): ReactElement {
  return (
    <div
      ref={rowRef}
      role="group"
      aria-label={label}
      className="lifafa-no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0"
    >
      {chips.map((chip) => {
        const active = chip.id === pressed;

        return (
          <button
            key={chip.id}
            type="button"
            aria-pressed={active}
            onClick={onPress === undefined ? undefined : () => onPress(chip.id)}
            className={`${CHIP} ${
              active
                ? "border-[var(--lifafa-marigold)] bg-[var(--lifafa-marigold)] text-[var(--lifafa-ink)]"
                : "border-[var(--lifafa-hairline)] text-[var(--lifafa-cream)] hover:border-[var(--lifafa-marigold)]"
            }`}
          >
            {chip.label}
          </button>
        );
      })}
    </div>
  );
}

/** One template: its preview (a link to its sample), its tags, its name and price, its sample, and Select. */
function TemplateCard({
  template,
  badges,
  selected,
  locked,
  onSelect,
  onLooked,
  first = false,
  firstRow = "priority",
  demoHref,
}: {
  template: TemplateConfig;
  /** Its tags, at most two, in the order shown (lib/cards/arrange.ts). */
  badges: readonly string[];
  selected: boolean;
  /** One of the first cards on the screen: its picture is asked for at once, ahead of the rest. */
  first?: boolean;
  /** "shell": only a first card draws its picture (GalleryFirstScreen). */
  firstRow?: FirstRow;
  /** The template's live demo, with the ad's tags on it. */
  demoHref: string;
  /** Costs more than a paid invitation was paid for: shown, and not selectable. */
  locked: boolean;
  /** Absent where the gallery is drawn before the page has run (GalleryFirstScreen). */
  onSelect?: (template: TemplateConfig) => void;
  /** The template looked at, for the ads: its live demo opened, or chosen. */
  onLooked?: (template: TemplateConfig) => void;
}): ReactElement {
  const ground = getPalette(template.baseDesign.style.paletteId);
  /* The tap on the picture or on "See live demo": the same link, and the same ViewContent. */
  const openDemo = onLooked === undefined ? undefined : () => onLooked(template);

  return (
    <li
      className={`flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-[var(--lifafa-ink-raised)] ${
        selected
          ? "border-[var(--lifafa-marigold)]"
          : "border-[var(--lifafa-hairline)]"
      }`}
    >
      {/*
        The picture opens the live demo too: it is what visitors tap. Out of
        the tab order and hidden from screen readers, because "See live demo"
        below is the same link, named.
      */}
      <a
        href={demoHref}
        onClick={openDemo}
        tabIndex={-1}
        aria-hidden="true"
        className="relative mx-1.5 mt-1.5 block aspect-[600/953] overflow-hidden rounded-lg border border-[var(--lifafa-hairline)] bg-[#f3ecdf] bg-cover bg-center"
        style={{ backgroundImage: `url(${FRAME})` }}
      >
        <GalleryPhone ground={ground.background}>
          {template.preview !== null && (first || firstRow !== "shell") ? (
            <Image
              src={template.preview}
              alt={`The ${template.name} template`}
              fill
              sizes={PREVIEW_SIZES}
              priority={first}
              /* The first row is the page's largest paint: asked for ahead of every script. */
              fetchPriority={first ? "high" : undefined}
              className="object-cover object-top"
            />
          ) : null}
        </GalleryPhone>
        {/*
          Its tags in the top corner, one under the other. Part of the picture's
          link, which screen readers skip, so they are said again beside the name.
          A short tag is the pill the New chip always was. A long one ("Christian
          bestseller", 136px as a short one, in a 128px column at 360px) drops the
          letter spacing and has 8px sides, so it is one line from 360px up
          (Christian 124px). Narrower still it may wrap, so its corners are half
          a one-line chip's height (its 1.6 line, padding and border): one line
          looks like the pill, two a rounded box, not a large oval.
        */}
        {badges.length > 0 ? (
          <span className="absolute top-2 right-2 z-[1] flex max-w-[calc(100%-1rem)] flex-col items-end gap-1">
            {badges.map((badge) => (
              <span
                key={badge}
                className={`${badge.length > LONG_TAG ? "rounded-[calc(0.8rem+1px)] px-2 tracking-normal" : "rounded-full px-2.5 tracking-[0.04em]"} border border-[var(--lifafa-hairline)] bg-[#fffcf6] py-1 text-center text-[0.6875rem] font-bold text-balance text-[var(--lifafa-marigold)] shadow-[0_1px_3px_rgb(92_60_30/0.25)]`}
              >
                {badge}
              </span>
            ))}
          </span>
        ) : null}
        {/* Bottom left, clear of the tags; the corner opposite says the picture opens the demo. */}
        {selected ? (
          <span className="absolute bottom-1.5 left-1.5 z-[1] rounded-full bg-[var(--lifafa-marigold)] px-2.5 py-1 text-[0.6875rem] font-semibold text-[var(--lifafa-ink)] shadow-[0_1px_3px_rgb(92_60_30/0.25)]">
            Selected
          </span>
        ) : null}
        {/* Says the picture opens something: the live demo, the same link. */}
        <span className="absolute right-1 bottom-1 flex h-8 w-8 items-center justify-center rounded-full border border-[var(--lifafa-hairline)] bg-[#fffcf6] text-[var(--paper-ink,#1e1b18)] shadow-[0_1px_3px_rgb(92_60_30/0.18)]">
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 11 11 5M6 5h5v5" />
          </svg>
        </span>
        <PendingOverlay />
      </a>

      <div className="flex min-w-0 flex-1 flex-col gap-2.5 p-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h3 className="font-[family-name:var(--font-display)] text-base leading-snug font-semibold break-words text-[var(--lifafa-cream)]">
            {template.name}
            {badges.length > 0 ? <span className="sr-only">{`, ${badges.join(", ")}`}</span> : null}
          </h3>
          <p className="text-xs text-[var(--lifafa-muted)]">
            {template.categoryLabel ?? CATEGORY_LABELS[template.category]}
          </p>
          {/* What the invitation costs on this template. A label: the charge is worked out on the server. */}
          {template.collection === "ai" ? (
            /* On a chip: the one collection priced under the others. */
            <p className="mt-1.5 self-start rounded-full border border-[var(--lifafa-marigold)] px-2.5 py-0.5 text-[0.9375rem] font-semibold text-[var(--lifafa-marigold)]">
              {formatPrice(template.price)}
            </p>
          ) : (
            <p className="mt-0.5 text-[0.9375rem] font-semibold text-[var(--lifafa-marigold)]">
              {formatPrice(template.price)}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          {/*
            The demo in this tab: its "Create this card" comes back to /create
            with this design chosen, and Back returns to the gallery with the
            card as it was (it is kept as it is typed; lib/cardAutosave.ts).
          */}
          <a
            href={demoHref}
            onClick={openDemo}
            className={`${CARD_BUTTON} border border-[var(--lifafa-hairline)] text-[var(--lifafa-cream)] hover:border-[var(--lifafa-marigold)]`}
          >
            <PendingLabel>See live demo</PendingLabel>
            <span className="sr-only">
              {" "}
              of {template.name}
            </span>
          </a>
          {locked ? (
            /* Said in place of the button, so the host knows why before they try. */
            <p className="text-xs leading-snug text-[var(--lifafa-muted)]">
              {UPGRADE_AFTER_PAYMENT_MESSAGE}
            </p>
          ) : (
            <button
              type="button"
              aria-pressed={selected}
              onClick={
                onSelect === undefined
                  ? undefined
                  : () => {
                      if (!selected) {
                        onLooked?.(template);
                      }

                      onSelect(template);
                    }
              }
              className={`${CARD_BUTTON} ${
                selected
                  ? "border border-[var(--lifafa-marigold)] text-[var(--lifafa-marigold)]"
                  : "bg-[var(--lifafa-marigold)] text-[var(--lifafa-ink)]"
              }`}
            >
              {selected ? "Selected" : "Select"}
              <span className="sr-only"> {template.name}</span>
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

/**
 * The gallery as it is drawn: its collections, the chips and every card.
 * No state and no hooks, so the server can draw it as the page's first
 * screen (GalleryFirstScreen) exactly as TemplateGallery draws it once the
 * page has run; TemplateGallery holds the chip pressed and the handlers.
 */
export function TemplateGalleryView({
  arrangement,
  selectedId,
  firstRow = "priority",
  paidPricePaise = null,
  collection: named = "all",
  onCollection,
  chipsRef,
  filter,
  onFilter,
  onSelect,
  onLooked,
  demoHref,
}: {
  /**
   * The order the designs are shown in and the tags on each, as the admin set
   * them (lib/cards/arrange.ts), worked out on the server: the same on the
   * server's first screen and in the wizard, so nothing moves.
   */
  arrangement: GalleryShown;
  /** The design chosen, or null while none is: nothing is chosen for a new card. */
  selectedId: string | null;
  /** On a paid invitation, the price of the template it was paid on; null before payment. */
  paidPricePaise?: number | null;
  /** Which collections are shown. Its chips are drawn only while the AI Collection has a design on offer. */
  collection?: CollectionFilter;
  onCollection?: (collection: CollectionFilter) => void;
  /** The row of collection chips, for the page that runs to bring the pressed one into view. */
  chipsRef?: Ref<HTMLDivElement>;
  filter: GalleryFilter;
  onFilter?: (filter: GalleryFilter) => void;
  onSelect?: (template: TemplateConfig) => void;
  onLooked?: (template: TemplateConfig) => void;
  /** A demo's path as its link is written: with the ad's tags once the page has run. */
  demoHref: (path: string) => string;
  /**
   * The pictures, the first row's always preloaded. "priority", where this
   * gallery is the page: every card's. "shell", where the server draws it as
   * the first screen (GalleryFirstScreen): the first row's alone, the rest
   * left to the gallery the wizard draws a moment later, so they do not
   * share a slow connection with the first row; below the first row a card
   * shows its colour until then.
   */
  firstRow?: FirstRow;
}): ReactElement {
  /*
    The panel behind every card is one file, and on the first row it is
    painted with the pictures: asked for in the page's head, beside them.
  */
  preload(FRAME, { as: "image", fetchPriority: "high" });

  const templates = inArrangedOrder(listedTemplates(), arrangement);
  const premium = templates.filter((template) => template.collection === "premium");
  const traditions = templates.filter(
    (template) => template.collection === "traditions",
  );
  const ai = templates.filter((template) => template.collection === "ai");
  /* Without an AI design on offer there are no chips to leave a filter by, so none is applied. */
  const collection: CollectionFilter = ai.length > 0 ? named : "all";
  const shows = (id: TemplateConfig["collection"]): boolean => collection === "all" || collection === id;

  /* The chips, in the gallery's own order, for the categories that have a template. */
  const present = new Set(traditions.flatMap(categoriesOf));
  const categories = CATEGORY_ORDER.filter((category) => present.has(category));
  const shown = traditions.filter(
    (template) => filter === "all" || categoriesOf(template).includes(filter),
  );

  const card = (template: TemplateConfig, index: number, first = false): ReactElement => (
    <TemplateCard
      key={template.id}
      template={template}
      badges={arrangement.badges[template.id] ?? []}
      first={first && index < FIRST_ROW}
      firstRow={firstRow}
      demoHref={demoHref(templateDemoPath(template.id))}
      selected={template.id === selectedId}
      locked={
        paidPricePaise !== null &&
        template.price > paidPricePaise &&
        template.id !== selectedId
      }
      onSelect={onSelect}
      onLooked={onLooked}
    />
  );

  return (
    <div className="flex min-w-0 flex-col gap-9">
      {ai.length > 0 ? (
        /* Nearer what it filters than one section is to the next. */
        <div className="-mb-3">
          <ChipRow label="Filter by collection" chips={COLLECTION_CHIPS} pressed={collection} onPress={onCollection} rowRef={chipsRef} />
        </div>
      ) : null}

      {premium.length > 0 && shows("premium") ? (
        <section aria-labelledby="gallery-premium" className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 id="gallery-premium" className={SECTION_HEADING}>
              Premium Collection
            </h2>
            <p className="text-xs leading-relaxed text-[var(--lifafa-muted)]">
              Designed from the envelope to the last page, for every wedding.
            </p>
          </div>
          <ul className={GRID}>{premium.map((template, index) => card(template, index, true))}</ul>
        </section>
      ) : null}

      {shows("traditions") ? (
        <section aria-labelledby="gallery-traditions" className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 id="gallery-traditions" className={SECTION_HEADING}>
              Traditions Collection
            </h2>
            <p className="text-xs leading-relaxed text-[var(--lifafa-muted)]">
              A card in your own tradition, or one for any occasion.
            </p>
          </div>

          <ChipRow<GalleryFilter>
            label="Filter the Traditions Collection"
            chips={(["all", ...categories] as const).map((entry) => ({
              id: entry,
              label: entry === "all" ? "All" : CATEGORY_LABELS[entry],
            }))}
            pressed={filter}
            onPress={onFilter}
          />

          <ul className={GRID}>{shown.map((template, index) => card(template, index, collection === "traditions"))}</ul>
        </section>
      ) : null}

      {ai.length > 0 && shows("ai") ? (
        <section aria-labelledby="gallery-ai" className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 id="gallery-ai" className={SECTION_HEADING}>
              Essentials Collection
            </h2>
            <p className="text-xs leading-relaxed text-[var(--lifafa-muted)]">
              Ready-made designs with every feature, at the lowest price.
            </p>
          </div>
          <ul className={GRID}>{ai.map((template, index) => card(template, index, collection === "ai"))}</ul>
        </section>
      ) : null}
    </div>
  );
}
