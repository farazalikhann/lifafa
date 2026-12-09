"use client";

import Link from "next/link";
import type { ReactElement } from "react";
import LinkPending from "@/components/landing/LinkPending";
import { useAdParamsHref } from "@/hooks/useAdParamsHref";
import { NEW_CARD_HREF } from "@/lib/wizardSteps";

/**
 * "Choose your design" on /reviews: back to /create's gallery, for a visitor
 * who came from its reviews' ticker (components/reviews/ReviewTicker.tsx) or
 * from an ad, with the ad's tags (hooks/useAdParamsHref.ts) so the visit
 * stays the ad's. The pressed label turns to "Opening…" at once (LinkPending).
 */
export default function ChooseDesignLink({ className }: { className: string }): ReactElement {
  const adHref = useAdParamsHref();

  return (
    <Link
      href={adHref(NEW_CARD_HREF)}
      /* Not fetched ahead, as the home page's links to /create are not. */
      prefetch={false}
      data-choose-design=""
      className={className}
    >
      <LinkPending>Choose your design</LinkPending>
    </Link>
  );
}
