"use client";

import { useId, useMemo, useState, type ReactElement } from "react";
import GuestTable from "@/components/dashboard/GuestTable";
import HeadcountSummary from "@/components/dashboard/HeadcountSummary";
import type { Guest } from "@/types/guest";

/** Which replies are shown: every one, the card's own link's, an extra link's, or a deleted link's. */
type LinkFilter = "all" | "main" | "deleted" | { id: string };

/**
 * The headcount and the guest list, for every link or for one.
 *
 * Only on an invitation with extra links (lib/inviteLinks.ts); every other
 * dashboard draws the headcount and the list straight, as it always has. Each
 * reply carries the link it came through, so choosing a link here shows that
 * link's replies and the headcount of exactly those guests. Replies through a
 * link the host has since deleted are kept, under "Deleted links".
 */
export default function GuestsByLink({
  guests,
  links,
}: {
  guests: readonly Guest[];
  links: readonly { id: string; label: string }[];
}): ReactElement {
  const [filter, setFilter] = useState<LinkFilter>("all");
  const labelId = useId();

  const known = useMemo(() => new Set(links.map((link) => link.id)), [links]);
  const deletedCount = guests.filter(
    (guest) => guest.inviteLinkId != null && !known.has(guest.inviteLinkId),
  ).length;

  const options: readonly { key: string; filter: LinkFilter; label: string; count: number }[] = [
    { key: "all", filter: "all", label: "All links", count: guests.length },
    {
      key: "main",
      filter: "main",
      label: "Main link",
      count: guests.filter((guest) => guest.inviteLinkId == null).length,
    },
    ...links.map((link) => ({
      key: link.id,
      filter: { id: link.id },
      label: link.label,
      count: guests.filter((guest) => guest.inviteLinkId === link.id).length,
    })),
    ...(deletedCount > 0
      ? [{ key: "deleted", filter: "deleted" as const, label: "Deleted links", count: deletedCount }]
      : []),
  ];

  const selectedKey =
    typeof filter === "string" ? filter : known.has(filter.id) ? filter.id : "all";

  const shown = useMemo(() => {
    if (selectedKey === "all") {
      return guests;
    }

    if (selectedKey === "main") {
      return guests.filter((guest) => guest.inviteLinkId == null);
    }

    if (selectedKey === "deleted") {
      return guests.filter(
        (guest) => guest.inviteLinkId != null && !known.has(guest.inviteLinkId),
      );
    }

    return guests.filter((guest) => guest.inviteLinkId === selectedKey);
  }, [guests, known, selectedKey]);

  return (
    <>
      <div className="flex flex-col gap-2">
        <p id={labelId} className="text-[0.8125rem] text-[var(--lifafa-muted)]">
          Replies from
        </p>
        <div role="group" aria-labelledby={labelId} className="flex flex-wrap gap-2">
          {options.map((option) => {
            const isSelected = option.key === selectedKey;

            return (
              <button
                key={option.key}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setFilter(option.filter)}
                className={[
                  "min-h-11 rounded-full border px-3.5 text-[0.8125rem] font-medium break-words transition-colors duration-150",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lifafa-marigold)]",
                  isSelected
                    ? "border-transparent bg-[var(--lifafa-ink)] text-[var(--lifafa-cream)] ring-2 ring-[var(--lifafa-marigold)]"
                    : "border-[var(--lifafa-hairline)] text-[var(--lifafa-muted)] hover:text-[var(--lifafa-cream)]",
                ].join(" ")}
              >
                {option.label}{" "}
                <span className="tabular-nums opacity-70">{option.count}</span>
              </button>
            );
          })}
        </div>
      </div>

      <HeadcountSummary guests={shown} />
      {/* Keyed by the link, so its reply filter starts from All for each. */}
      <GuestTable key={selectedKey} guests={shown} />
    </>
  );
}
