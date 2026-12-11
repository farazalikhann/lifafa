"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition, type ReactElement } from "react";
import {
  createInviteLink,
  deleteInviteLink,
  updateInviteLink,
} from "@/lib/db/inviteLinks";
import { INVITE_LINK_LABEL_MAX, MAX_INVITE_LINKS } from "@/lib/inviteLinks";
import type { PanelFunction, PanelLink, SavedPanelLink } from "@/lib/inviteLinkView";

type CopyState = "idle" | "copied" | "unavailable";

const BUTTON_PRIMARY =
  "min-h-11 rounded-full bg-[var(--lifafa-marigold)] px-4 text-[0.8125rem] font-semibold whitespace-nowrap text-[var(--lifafa-ink)] transition-transform duration-150 hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lifafa-marigold)] disabled:opacity-60 disabled:hover:translate-y-0 sm:text-sm";
const BUTTON_SECONDARY =
  "flex min-h-11 items-center justify-center rounded-full border border-[var(--lifafa-hairline)] px-4 text-[0.8125rem] font-medium whitespace-nowrap text-[var(--lifafa-cream)] transition-colors duration-150 hover:border-[var(--lifafa-marigold)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lifafa-marigold)] disabled:opacity-60 sm:text-sm";
const BUTTON_TEXT =
  "min-h-11 rounded px-1 text-[0.8125rem] font-medium text-[var(--lifafa-marigold)] underline decoration-transparent underline-offset-4 transition-colors duration-200 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lifafa-marigold)]";

function repliesLabel(count: number): string {
  return count === 1 ? "1 reply" : `${count} replies`;
}

/** A link's address with Copy and Share on WhatsApp beside it. */
function LinkActions({
  url,
  whatsappHref,
  name,
}: {
  url: string;
  whatsappHref: string | null;
  /** What the link is called, for the field's label. */
  name: string;
}): ReactElement {
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fieldId = useId();

  const flash = (state: CopyState): void => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
    }
    setCopyState(state);
    timer.current = setTimeout(() => setCopyState("idle"), 2000);
  };

  const handleCopy = async (): Promise<void> => {
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
      inputRef.current?.select();
      flash("unavailable");
      return;
    }

    try {
      await navigator.clipboard.writeText(url);
      flash("copied");
    } catch {
      inputRef.current?.select();
      flash("unavailable");
    }
  };

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <label htmlFor={fieldId} className="sr-only">
        {name}: link
      </label>
      <input
        id={fieldId}
        ref={inputRef}
        type="text"
        value={url}
        readOnly
        onFocus={(event) => event.currentTarget.select()}
        className="min-h-11 w-full min-w-0 flex-1 rounded-xl border border-[var(--lifafa-hairline)] bg-[var(--lifafa-ink)] px-4 text-[0.8125rem] text-[var(--lifafa-cream)] focus:border-[var(--lifafa-marigold)] focus:ring-2 focus:ring-[var(--lifafa-marigold)]/30 focus:outline-none sm:text-sm"
      />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => void handleCopy()}
          aria-live="polite"
          className={`${BUTTON_PRIMARY} flex-1 sm:flex-none`}
        >
          {copyState === "copied" ? "Copied" : copyState === "unavailable" ? "Press Ctrl+C" : "Copy link"}
        </button>
        {whatsappHref === null ? null : (
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className={`${BUTTON_SECONDARY} flex-1 sm:flex-none`}
          >
            Share on WhatsApp
          </a>
        )}
      </div>
    </div>
  );
}

/** The add and edit form: a name and the functions, at least one. */
function LinkForm({
  functions,
  initial,
  submitLabel,
  onSave,
  onCancel,
}: {
  functions: readonly PanelFunction[];
  initial: { label: string; functionIds: readonly string[] };
  submitLabel: string;
  onSave: (
    label: string,
    functionIds: string[],
  ) => Promise<{ ok: true } | { ok: false; field?: "label" | "functions"; error: string }>;
  onCancel: () => void;
}): ReactElement {
  const [label, setLabel] = useState(initial.label);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(
    () => new Set(initial.functionIds),
  );
  const [error, setError] = useState<{ field?: "label" | "functions"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const labelId = useId();
  const labelHintId = useId();
  const errorId = useId();
  const legendId = useId();
  const labelRef = useRef<HTMLInputElement | null>(null);
  const firstBoxRef = useRef<HTMLInputElement | null>(null);

  const submit = (): void => {
    const name = label.trim();
    const ids = functions.map((entry) => entry.id).filter((id) => chosen.has(id));

    if (name.length === 0) {
      setError({ field: "label", text: "Give the link a name, for example Family." });
      labelRef.current?.focus();
      return;
    }

    if ([...name].length > INVITE_LINK_LABEL_MAX) {
      setError({ field: "label", text: `Keep the name to ${INVITE_LINK_LABEL_MAX} characters.` });
      labelRef.current?.focus();
      return;
    }

    if (ids.length === 0) {
      setError({ field: "functions", text: "Choose at least one function." });
      firstBoxRef.current?.focus();
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await onSave(name, ids);

      if (!result.ok) {
        setError({ field: result.field, text: result.error });
        if (result.field === "label") {
          labelRef.current?.focus();
        } else if (result.field === "functions") {
          firstBoxRef.current?.focus();
        }
      }
    });
  };

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="flex flex-col gap-4 rounded-xl border border-[var(--lifafa-hairline)] bg-[var(--lifafa-ink)] p-4"
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor={labelId} className="text-[0.8125rem] font-medium text-[var(--lifafa-cream)]">
          Name
        </label>
        <input
          id={labelId}
          ref={labelRef}
          type="text"
          value={label}
          maxLength={INVITE_LINK_LABEL_MAX}
          autoComplete="off"
          placeholder="Family"
          aria-invalid={error?.field === "label" ? true : undefined}
          aria-describedby={error?.field === "label" ? `${labelHintId} ${errorId}` : labelHintId}
          onChange={(event) => setLabel(event.target.value)}
          className="min-h-11 w-full rounded-xl border border-[var(--lifafa-hairline)] bg-[var(--lifafa-ink-raised)] px-4 text-sm text-[var(--lifafa-cream)] placeholder:text-[var(--lifafa-muted)] focus:border-[var(--lifafa-marigold)] focus:ring-2 focus:ring-[var(--lifafa-marigold)]/30 focus:outline-none"
        />
        <p id={labelHintId} className="text-xs text-[var(--lifafa-muted)]">
          Only you see this name. Guests see the card.
        </p>
      </div>

      <fieldset
        aria-describedby={error?.field === "functions" ? errorId : undefined}
        className="flex flex-col gap-1"
      >
        <legend id={legendId} className="mb-1.5 text-[0.8125rem] font-medium text-[var(--lifafa-cream)]">
          Functions on this link
        </legend>
        {functions.map((entry, index) => (
          <label
            key={entry.id}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-1 text-sm text-[var(--lifafa-cream)]"
          >
            <input
              ref={index === 0 ? firstBoxRef : undefined}
              type="checkbox"
              checked={chosen.has(entry.id)}
              onChange={(event) => {
                const checked = event.target.checked;
                setChosen((current) => {
                  const next = new Set(current);
                  if (checked) {
                    next.add(entry.id);
                  } else {
                    next.delete(entry.id);
                  }
                  return next;
                });
              }}
              className="h-5 w-5 shrink-0 accent-[var(--lifafa-marigold)]"
            />
            <span className="min-w-0">
              <span className="block break-words">{entry.label.length > 0 ? entry.label : "Untitled function"}</span>
              {entry.when === null ? null : (
                <span className="block text-xs text-[var(--lifafa-muted)]">{entry.when}</span>
              )}
            </span>
          </label>
        ))}
      </fieldset>

      {error === null ? null : (
        <p id={errorId} role="alert" className="text-[0.8125rem] text-[var(--lifafa-rose)]">
          {error.text}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className={BUTTON_PRIMARY}>
          {pending ? "Saving" : submitLabel}
        </button>
        <button type="button" onClick={onCancel} disabled={pending} className={BUTTON_SECONDARY}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** Delete, asked once more in place: the link stops opening the card at once. */
function DeleteConfirm({
  link,
  onDone,
  onCancel,
}: {
  link: PanelLink;
  onDone: () => void;
  onCancel: () => void;
}): ReactElement {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-[var(--lifafa-rose)]/40 bg-[var(--lifafa-rose)]/10 p-4">
      <p className="text-sm text-[var(--lifafa-cream)]">
        Delete {link.label}? Guests who have this link will no longer be able to open the card.
        Replies already sent through it stay in your guest list.
      </p>
      {error === null ? null : (
        <p role="alert" className="text-[0.8125rem] text-[var(--lifafa-rose)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const result = await deleteInviteLink(link.id);

              if (result.ok) {
                onDone();
              } else {
                setError(result.error);
              }
            })
          }
          className="min-h-11 rounded-full bg-[var(--lifafa-rose)] px-4 text-[0.8125rem] font-semibold whitespace-nowrap text-[var(--lifafa-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lifafa-rose)] disabled:opacity-60 sm:text-sm"
        >
          {pending ? "Deleting" : "Delete link"}
        </button>
        <button type="button" onClick={onCancel} disabled={pending} className={BUTTON_SECONDARY}>
          Keep it
        </button>
      </div>
    </div>
  );
}

/**
 * The card's links: its own, which shows every function, and up to
 * MAX_INVITE_LINKS extra ones, each showing only the functions the host chose
 * for it (lib/inviteLinks.ts). Each with its address, Copy and Share on
 * WhatsApp, and how many guests replied through it; the extra ones can be
 * added, renamed, given other functions or deleted.
 *
 * Only on an invitation an admin has turned the feature on for: without it the
 * dashboard has no such panel at all. The page reads the links and works out
 * every address and message on the server (lib/inviteLinkView.ts). Each change
 * goes through an action in lib/db/inviteLinks.ts, which answers with the
 * link's row as saved, worked out the same way; the panel shows that at once,
 * over the page's own list, and asks for the page again so the guest list's
 * filter catches up. Not only the refresh: on this Next.js version the page an
 * action sends back was sometimes never shown (see ReviewAdminList), and a
 * link the host has just added must not be missing from the list.
 */
export default function InviteLinksPanel({
  eventId,
  main,
  links,
  functions,
}: {
  eventId: string;
  main: { url: string; replies: number; whatsappHref: string };
  links: readonly PanelLink[];
  functions: readonly PanelFunction[];
}): ReactElement {
  /* What is open: the add form, one link's edit form, or one link's delete question. */
  const [open, setOpen] = useState<
    { kind: "add" } | { kind: "edit"; id: string } | { kind: "delete"; id: string } | null
  >(null);
  const [notice, setNotice] = useState<string | null>(null);
  /*
    What this panel has saved since the page was drawn: each link as an action
    returned it, by id, and the ids it deleted. Its count of replies always
    comes from the page, and a link added here has none yet.
  */
  const [saved, setSaved] = useState<ReadonlyMap<string, SavedPanelLink>>(new Map());
  const [deleted, setDeleted] = useState<ReadonlySet<string>>(new Set());
  const router = useRouter();
  const headingId = useId();
  const keep = (link: SavedPanelLink) => {
    setSaved((before) => new Map(before).set(link.id, link));
    router.refresh();
  };
  const shown: PanelLink[] = [
    ...links.map((link) => {
      const own = saved.get(link.id);
      return own === undefined ? link : { ...own, replies: link.replies };
    }),
    ...[...saved.values()]
      .filter((own) => !links.some((link) => link.id === own.id))
      .map((own) => ({ ...own, replies: 0 })),
  ].filter((link) => !deleted.has(link.id));
  const full = shown.length >= MAX_INVITE_LINKS;

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4 rounded-2xl border border-[var(--lifafa-hairline)] bg-[var(--lifafa-ink-raised)] p-4 sm:p-5"
    >
      <div className="flex flex-col gap-1">
        <h2 id={headingId} className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--lifafa-cream)]">
          Invite links
        </h2>
        <p className="text-[0.8125rem] leading-relaxed text-[var(--lifafa-muted)]">
          Send each group a link that shows only the functions they are invited to.
          The main link shows every function.
        </p>
      </div>

      <p aria-live="polite" className="sr-only">
        {notice ?? ""}
      </p>

      <ul className="flex flex-col gap-3">
        <li className="flex flex-col gap-3 border-t border-[var(--lifafa-hairline)] pt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h3 className="text-sm font-semibold text-[var(--lifafa-cream)]">Main link</h3>
            <p className="text-xs text-[var(--lifafa-muted)] tabular-nums">{repliesLabel(main.replies)}</p>
          </div>
          <p className="text-[0.8125rem] text-[var(--lifafa-muted)]">Every function</p>
          <LinkActions url={main.url} whatsappHref={main.whatsappHref} name="Main link" />
        </li>

        {shown.map((link) => {
          const editing = open?.kind === "edit" && open.id === link.id;
          const deleting = open?.kind === "delete" && open.id === link.id;

          return (
            <li key={link.id} className="flex flex-col gap-3 border-t border-[var(--lifafa-hairline)] pt-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <h3 className="min-w-0 text-sm font-semibold break-words text-[var(--lifafa-cream)]">
                  {link.label}
                </h3>
                <p className="text-xs text-[var(--lifafa-muted)] tabular-nums">{repliesLabel(link.replies)}</p>
              </div>
              <p className="text-[0.8125rem] break-words text-[var(--lifafa-muted)]">
                {link.functionNames.length > 0
                  ? link.functionNames.join(", ")
                  : "None of its functions is on the card any more, so this link opens nothing. Edit it to choose again."}
              </p>

              {editing ? (
                <LinkForm
                  functions={functions}
                  initial={{ label: link.label, functionIds: link.functionIds }}
                  submitLabel="Save changes"
                  onSave={async (label, functionIds) => {
                    const result = await updateInviteLink(link.id, label, functionIds);
                    if (result.ok) {
                      keep(result.link);
                      setOpen(null);
                      setNotice(`${result.link.label} saved.`);
                    }
                    return result;
                  }}
                  onCancel={() => setOpen(null)}
                />
              ) : (
                <LinkActions url={link.url} whatsappHref={link.whatsappHref} name={link.label} />
              )}

              {deleting ? (
                <DeleteConfirm
                  link={link}
                  onDone={() => {
                    setDeleted((before) => new Set(before).add(link.id));
                    router.refresh();
                    setOpen(null);
                    setNotice(`${link.label} deleted.`);
                  }}
                  onCancel={() => setOpen(null)}
                />
              ) : editing ? null : (
                <div className="flex gap-4">
                  <button type="button" onClick={() => setOpen({ kind: "edit", id: link.id })} className={BUTTON_TEXT}>
                    Edit
                  </button>
                  <button type="button" onClick={() => setOpen({ kind: "delete", id: link.id })} className={BUTTON_TEXT}>
                    Delete
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="border-t border-[var(--lifafa-hairline)] pt-4">
        {open?.kind === "add" ? (
          <LinkForm
            functions={functions}
            initial={{ label: "", functionIds: [] }}
            submitLabel="Add link"
            onSave={async (label, functionIds) => {
              const result = await createInviteLink(eventId, label, functionIds);
              if (result.ok) {
                keep(result.link);
                setOpen(null);
                setNotice(`${result.link.label} added.`);
              }
              return result;
            }}
            onCancel={() => setOpen(null)}
          />
        ) : full ? (
          <p className="text-[0.8125rem] text-[var(--lifafa-muted)]">
            You have {MAX_INVITE_LINKS} extra links, the most a card can have.
          </p>
        ) : (
          <button type="button" onClick={() => setOpen({ kind: "add" })} className={BUTTON_SECONDARY}>
            Add a link
          </button>
        )}
      </div>
    </section>
  );
}
