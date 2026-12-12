"use client";

import { Fragment, type ReactElement } from "react";
import { useInView } from "@/hooks/useInView";
import { hasCustomContent } from "@/lib/cardSections";
import {
  REVEAL_BASE,
  SECTION_REVEAL_OPTIONS,
  lineDelay,
  revealClass,
} from "@/lib/cardFormat";
import { cardPx } from "@/lib/cardScale";
import { phoneNumbersIn } from "@/lib/contacts";
import { textRoles, type Theme } from "@/lib/themes";
import type { CustomSection as CustomSectionData } from "@/types/customSection";

/**
 * A host-authored section. Renders nothing at all when both fields are empty —
 * CardCanvas filters it out of the running order in that case, so its divider
 * disappears with it, matching how MessageSection behaves.
 *
 * Both sides call `hasCustomContent`, so there is one definition of "empty"
 * rather than two that could drift apart and strand a divider.
 */
export default function CustomSection({
  section,
  theme,
  minHeight,
  pad,
  dialNumbers = false,
}: {
  section: CustomSectionData;
  theme: Theme;
  minHeight: string;
  /** Content inset, top and bottom, in px — see CoverSection for what it is for. */
  pad: number;
  /**
   * Phone numbers in the body as tel: links (phoneNumbersIn, lib/contacts.ts),
   * for a template that asks; every other card draws the body as plain text.
   */
  dialNumbers?: boolean;
}): ReactElement | null {
  const { ref, isInView } = useInView<HTMLElement>(SECTION_REVEAL_OPTIONS);

  if (!hasCustomContent(section)) {
    return null;
  }

  const heading = section.heading.trim();
  const body = section.body.trim();

  const reveal = `${REVEAL_BASE} ${revealClass(isInView)}`;

  return (
    <section
      ref={ref}
      /* A hook for a card's own styling (CardConfig.customCss): the host's section id. */
      data-custom-section={section.id}
      className="flex flex-col items-center justify-center px-7 text-center"
      style={{
        minHeight,
        paddingTop: cardPx(pad),
        paddingBottom: cardPx(pad),
        gap: `calc(1.25 * var(--card-rem, 1rem) * var(--card-gap-scale, 1))`,
      }}
    >
      {heading.length > 0 ? (
        <div className={reveal} style={lineDelay(0)}>
          <p
            className="tracking-[0.28em] break-words text-[calc(0.84*var(--card-rem,1rem))] uppercase text-balance"
            style={{
              color: textRoles(theme).heading,
              fontFamily: "var(--card-heading)",
              fontWeight: "var(--card-heading-weight)" as unknown as number,
            }}
          >
            {heading}
          </p>
        </div>
      ) : null}

      {body.length > 0 ? (
        <div className={reveal} style={lineDelay(1)}>
          <p
            data-custom-body=""
            className="max-w-[32ch] text-[calc(1.0625*var(--card-rem,1rem))] leading-relaxed break-words whitespace-pre-line text-pretty"
            style={{ color: textRoles(theme).body }}
          >
            {/*
              Each line in a span of its own, with the line breaks between them
              still text, so it reads exactly as one block did; the spans are
              hooks for a card's own styling (CardConfig.customCss), by line.
            */}
            {body.split("\n").map((line, index, lines) => (
              <Fragment key={index}>
                <span data-line={index}>{dialNumbers ? <Dialable line={line} /> : line}</span>
                {index < lines.length - 1 ? "\n" : null}
              </Fragment>
            ))}
          </p>
        </div>
      ) : null}
    </section>
  );
}

/**
 * One line of the body with each phone number in it a tel: link: the same
 * words, the number underlined and kept on one line, so a guest taps it to
 * ring. Only the digits and a leading plus reach the link (telHref).
 */
function Dialable({ line }: { line: string }): ReactElement {
  return (
    <>
      {phoneNumbersIn(line).map((piece, index) =>
        piece.tel === null ? (
          <Fragment key={index}>{piece.text}</Fragment>
        ) : (
          <a
            key={index}
            href={piece.tel}
            className="whitespace-nowrap underline decoration-1 underline-offset-[0.2em]"
            style={{ color: "inherit" }}
          >
            {piece.text}
          </a>
        ),
      )}
    </>
  );
}
