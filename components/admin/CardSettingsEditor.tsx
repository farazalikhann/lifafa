"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ReactElement } from "react";
import { saveCardSettingsAction } from "@/app/admin/cards/actions";
import type { AdminCard, AdminCardGroup, AdminCards } from "@/lib/admin/cards";
import type { CardGroupId } from "@/lib/cards/arrange";
import {
  BESTSELLER_DAYS,
  BESTSELLER_MIN_ORDERS,
  MANUAL_TAGS,
  MANUAL_TAG_LABELS,
  MAX_BADGES,
  TRADITION_BESTSELLER_MIN_ORDERS,
  cardBadges,
  type ManualTag,
} from "@/lib/cards/tags";

/**
 * /admin/cards: every listed design, grouped as the gallery shows them, with
 * Up and Down for its place in its group, switches for its tags and for
 * hiding its automatic tag, what its card will show, and one Save for the
 * lot.
 *
 * Changes stay on this page until Save. What Save stores comes back from the
 * action (saveCardSettingsAction), and the page then shows that: the order
 * and tags as stored and the paid orders counted again, without waiting for
 * the page to be drawn again (on this Next.js version a revalidated page was
 * sometimes never shown; see ReviewAdminList).
 *
 * Plain awaits, no useTransition, for the reason in ReviewAdminCard.
 */

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900";
const FOCUS_WITHIN =
  "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-zinc-900";
const MOVE_BUTTON = `inline-flex h-11 w-11 items-center justify-center rounded-md border border-zinc-300 bg-white text-zinc-900 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-white ${FOCUS}`;
/* The tags as the gallery draws them, in the admin's colours. */
const TAG_PILL = "rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[0.6875rem] leading-tight font-bold tracking-[0.04em] text-amber-800";

/** What Save would change: every group's order and every design's tags and switch. */
function snapshot(groups: readonly AdminCardGroup[]): string {
  return JSON.stringify(groups.map((group) => [group.id, group.cards.map((card) => [card.id, card.tags, card.hideAutoTag])]));
}

function ordersLabel(orders: number): string {
  return `${orders} paid order${orders === 1 ? "" : "s"} in ${BESTSELLER_DAYS} days`;
}

export default function CardSettingsEditor({ initial }: { initial: AdminCards }): ReactElement {
  const [saved, setSaved] = useState<AdminCards>(initial);
  const [groups, setGroups] = useState<AdminCardGroup[]>(initial.groups);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ kind: "saved" | "error"; text: string } | null>(null);
  const [announcement, setAnnouncement] = useState("");
  /* After Up or Down, focus follows the design it moved: its same button, or the other where that one has stopped. */
  const [moved, setMoved] = useState<{ id: string; direction: "up" | "down" } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const dirty = snapshot(groups) !== snapshot(saved.groups);
  const canSave = saved.settings === "ok";

  useEffect(() => {
    if (moved === null) {
      return;
    }

    const root = rootRef.current;
    const pressed = root?.querySelector<HTMLButtonElement>(`[data-move="${moved.direction}"][data-card="${moved.id}"]`);
    const other = root?.querySelector<HTMLButtonElement>(
      `[data-move="${moved.direction === "up" ? "down" : "up"}"][data-card="${moved.id}"]`,
    );
    (pressed !== null && pressed !== undefined && !pressed.disabled ? pressed : other)?.focus();
    setMoved(null);
  }, [moved]);

  /* Leaving with changes not saved asks first. */
  useEffect(() => {
    if (!dirty) {
      return;
    }

    const warn = (event: BeforeUnloadEvent): void => {
      event.preventDefault();
    };

    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function change(next: AdminCardGroup[]): void {
    setGroups(next);
    setResult(null);
  }

  function move(groupId: CardGroupId, index: number, direction: "up" | "down"): void {
    const to = direction === "up" ? index - 1 : index + 1;
    const group = groups.find((entry) => entry.id === groupId);

    if (group === undefined || to < 0 || to >= group.cards.length) {
      return;
    }

    const cards = [...group.cards];
    const [card] = cards.splice(index, 1);
    cards.splice(to, 0, card);
    change(groups.map((entry) => (entry.id === groupId ? { ...entry, cards } : entry)));
    setAnnouncement(`${card.name} moved ${direction}: ${to + 1} of ${cards.length} in ${group.label}.`);
    setMoved({ id: card.id, direction });
  }

  function update(groupId: CardGroupId, cardId: string, next: Partial<Pick<AdminCard, "tags" | "hideAutoTag">>): void {
    change(
      groups.map((group) =>
        group.id === groupId
          ? { ...group, cards: group.cards.map((card) => (card.id === cardId ? { ...card, ...next } : card)) }
          : group,
      ),
    );
  }

  function toggleTag(groupId: CardGroupId, card: AdminCard, tag: ManualTag): void {
    const tags = card.tags.includes(tag) ? card.tags.filter((entry) => entry !== tag) : [...card.tags, tag];
    update(groupId, card.id, { tags: MANUAL_TAGS.filter((entry) => tags.includes(entry)) });
  }

  async function save(): Promise<void> {
    if (pending || !dirty || !canSave) {
      return;
    }

    setPending(true);
    setResult(null);

    try {
      const response = await saveCardSettingsAction({
        groups: groups.map((group) => ({ id: group.id, order: group.cards.map((card) => card.id) })),
        cards: groups.flatMap((group) =>
          group.cards.map((card) => ({ id: card.id, tags: card.tags, hideAutoTag: card.hideAutoTag })),
        ),
      });

      if (response.ok) {
        setSaved(response.cards);
        setGroups(response.cards.groups);
        setResult({ kind: "saved", text: "Saved. /create and the home page show it from their next visit." });
        return;
      }

      setResult({ kind: "error", text: response.error });
    } catch {
      setResult({ kind: "error", text: "Could not reach the server. Please try again." });
    } finally {
      setPending(false);
    }
  }

  return (
    <div ref={rootRef} className="mt-4">
      {saved.settings === "missing" ? (
        <p className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Migration 0022 has not been run in Supabase yet, so the gallery shows the designs in the code&apos;s order
          with its New tags, as before. Run it, then reload this page to arrange them here.
        </p>
      ) : null}
      {saved.settings === "failed" ? (
        <p role="alert" className="mb-4 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
          Could not read the saved order and tags. The gallery shows the code&apos;s order until they can be read.
          Reload to try again.
        </p>
      ) : null}
      {saved.sales !== "ok" && saved.settings === "ok" ? (
        <p className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Paid orders could not be counted just now, so no card has an automatic tag. Reload to try again.
        </p>
      ) : null}

      <details className="mb-5 rounded-lg border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-600">
        <summary className={`cursor-pointer rounded font-medium text-zinc-900 ${FOCUS}`}>How the tags work</summary>
        <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-xs leading-relaxed">
          <li>
            {`Bestseller is automatic: the design with the most paid orders in the last ${BESTSELLER_DAYS} days, at least ${BESTSELLER_MIN_ORDERS}. Each tradition's most bought design, at least ${TRADITION_BESTSELLER_MIN_ORDERS}, gets that tradition's tag, such as Hindu bestseller, Nikah bestseller or Classic bestseller. A design that is both shows only Bestseller.`}
          </li>
          <li>Only real paid orders count: test accounts and payments under ₹100 are left out.</li>
          <li>{`A card shows at most ${MAX_BADGES} tags: Bestseller first, then Our pick, then the rest.`}</li>
          <li>Hide automatic tag keeps Bestseller off that card; no other design gets it instead.</li>
        </ul>
      </details>

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      <div className="flex flex-col gap-8">
        {groups.map((group) => (
          <section key={group.id} aria-labelledby={`cards-${group.id}`}>
            <h2 id={`cards-${group.id}`} className="text-sm font-semibold text-zinc-900">
              {group.label}
              <span className="ml-2 text-xs font-normal text-zinc-500">{`${group.cards.length} design${group.cards.length === 1 ? "" : "s"}`}</span>
            </h2>
            <ol className="mt-2 flex flex-col gap-2">
              {group.cards.map((card, index) => (
                <CardRow
                  key={card.id}
                  card={card}
                  position={index + 1}
                  first={index === 0}
                  last={index === group.cards.length - 1}
                  onMove={(direction) => move(group.id, index, direction)}
                  onToggleTag={(tag) => toggleTag(group.id, card, tag)}
                  onToggleHide={(hide) => update(group.id, card.id, { hideAutoTag: hide })}
                />
              ))}
            </ol>
          </section>
        ))}
      </div>

      {/* The Save bar stays at the foot of the screen while the list scrolls. */}
      <div className="sticky bottom-0 z-10 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-t-lg border border-b-0 border-zinc-200 bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgb(0_0_0/0.06)]">
        <p
          role="status"
          className={`min-w-0 flex-1 text-sm ${
            result?.kind === "error" ? "text-red-700" : result?.kind === "saved" ? "text-green-700" : "text-zinc-500"
          }`}
        >
          {result !== null ? result.text : dirty ? "Unsaved changes." : "No changes."}
        </p>
        <button
          type="button"
          /* aria-disabled rather than disabled, so focus stays on it after a save. */
          aria-disabled={pending || !dirty || !canSave}
          onClick={() => void save()}
          className={`inline-flex min-h-11 items-center justify-center rounded-md px-5 text-sm font-semibold transition-colors ${FOCUS} ${
            pending || !dirty || !canSave
              ? "cursor-not-allowed bg-zinc-200 text-zinc-500"
              : "bg-zinc-900 text-white hover:bg-zinc-700"
          }`}
        >
          {pending ? "Saving..." : "Save"}
        </button>
      </div>
    </div>
  );
}

function CardRow({
  card,
  position,
  first,
  last,
  onMove,
  onToggleTag,
  onToggleHide,
}: {
  card: AdminCard;
  position: number;
  first: boolean;
  last: boolean;
  onMove: (direction: "up" | "down") => void;
  onToggleTag: (tag: ManualTag) => void;
  onToggleHide: (hide: boolean) => void;
}): ReactElement {
  const shown = cardBadges(card.auto, card.tags, card.hideAutoTag);

  return (
    <li className="rounded-lg border border-zinc-200 bg-white p-3 sm:p-4">
      <div className="flex gap-3">
        <div className="relative h-[76px] w-12 shrink-0 overflow-hidden rounded border border-zinc-200 bg-zinc-100">
          {card.preview !== null ? (
            <Image src={card.preview} alt="" fill sizes="48px" className="object-cover object-top" />
          ) : null}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-semibold break-words text-zinc-900">
                <span className="text-zinc-500 tabular-nums">{`${position}. `}</span>
                {card.name}
              </p>
              <p className="mt-0.5 text-xs text-zinc-500">{`${card.priceLabel} · ${ordersLabel(card.orders)}`}</p>
            </div>
            <div className="flex shrink-0 gap-1">
              <button
                type="button"
                data-move="up"
                data-card={card.id}
                disabled={first}
                aria-label={`Move ${card.name} up`}
                onClick={() => onMove("up")}
                className={MOVE_BUTTON}
              >
                <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" />
                </svg>
              </button>
              <button
                type="button"
                data-move="down"
                data-card={card.id}
                disabled={last}
                aria-label={`Move ${card.name} down`}
                onClick={() => onMove("down")}
                className={MOVE_BUTTON}
              >
                <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M8 3v10M3.5 8.5 8 13l4.5-4.5" />
                </svg>
              </button>
            </div>
          </div>

          <p className="mt-1.5 text-xs text-zinc-600">
            {card.auto !== null ? (
              <>
                {"Automatic tag: "}
                <span className="font-semibold text-zinc-900">{card.auto}</span>
                {card.hideAutoTag ? " (hidden)" : ""}
              </>
            ) : (
              "No automatic tag."
            )}
          </p>
        </div>
      </div>

      <fieldset className="mt-3">
        <legend className="text-xs font-medium text-zinc-700">
          Tags<span className="sr-only">{` for ${card.name}`}</span>
        </legend>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {MANUAL_TAGS.map((tag) => {
            const on = card.tags.includes(tag);

            return (
              <label
                key={tag}
                className={`inline-flex min-h-10 cursor-pointer items-center rounded-full border px-3.5 text-sm font-medium transition-colors ${FOCUS_WITHIN} ${
                  on ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-100"
                }`}
              >
                <input type="checkbox" checked={on} onChange={() => onToggleTag(tag)} className="sr-only" />
                {MANUAL_TAG_LABELS[tag]}
              </label>
            );
          })}
        </div>
      </fieldset>

      <label className={`mt-3 flex cursor-pointer items-center justify-between gap-4 rounded-md ${FOCUS_WITHIN}`}>
        <span className="text-sm text-zinc-900">
          Hide automatic tag<span className="sr-only">{` on ${card.name}`}</span>
        </span>
        <span className="relative inline-flex h-7 w-12 shrink-0 items-center">
          <input
            type="checkbox"
            role="switch"
            checked={card.hideAutoTag}
            onChange={(event) => onToggleHide(event.target.checked)}
            className="peer sr-only"
          />
          <span aria-hidden="true" className="absolute inset-0 rounded-full bg-zinc-300 transition-colors peer-checked:bg-zinc-900" />
          <span
            aria-hidden="true"
            className="absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5 motion-reduce:transition-none"
          />
        </span>
      </label>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-zinc-100 pt-2.5 text-xs text-zinc-500">
        <span>On the card:</span>
        {shown.length > 0 ? (
          shown.map((badge) => (
            <span key={badge} className={TAG_PILL}>
              {badge}
            </span>
          ))
        ) : (
          <span>no tags</span>
        )}
      </div>
    </li>
  );
}
