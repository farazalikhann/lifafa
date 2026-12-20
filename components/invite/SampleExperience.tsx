"use client";

import { useLayoutEffect, useState, type ComponentProps, type ReactElement } from "react";
import InviteExperience from "@/components/invite/InviteExperience";
import { sampleOnItsDays } from "@/lib/sampleDates";

/**
 * A sample invitation (/demo/*) as a guest's page draws one, its dates ahead
 * whatever the age of the page (lib/sampleDates.ts).
 *
 * The first render is the server's, dates and all, so the two agree. Then,
 * before anything is painted, the dates are asked for again by the visitor's
 * own clock: the same ones nearly always, and nothing is drawn again; on a
 * page kept since an earlier week, the ones it should have had.
 */
export default function SampleExperience({
  event: built,
  ...rest
}: ComponentProps<typeof InviteExperience>): ReactElement {
  const [event, setEvent] = useState(built);

  useLayoutEffect(() => {
    setEvent(sampleOnItsDays(built, new Date()));
  }, [built]);

  return <InviteExperience event={event} {...rest} />;
}
