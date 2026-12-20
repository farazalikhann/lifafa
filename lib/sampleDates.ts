import { istDayKey } from "@/lib/cardFormat";
import type { StoredEvent } from "@/types/database";

/**
 * The days a sample invitation (/demo/*) is on: always ahead.
 *
 * A sample is written with fixed dates (lib/templateSamples.ts,
 * lib/demoCards.ts), and a fixed date passes: from 13 December 2026 every demo
 * said "Thank you for celebrating with us" where its countdown was. So the
 * dates written there only say how the functions stand around the main day,
 * and the whole set is moved, together, to a main day about six weeks from now.
 *
 * ON THE SERVER EACH TIME IT IS DRAWN (templateDemoEvent, demoNikah), and the
 * demo pages are built again every hour. AND IN THE BROWSER
 * (components/invite/SampleExperience.tsx), because a page kept on the server
 * is handed out once more as it was before it is built again, and one nobody
 * opened for two months would be that old. Both use the function below, so
 * they agree, and so does the calendar file, which is written at the tap.
 *
 * For samples alone. Nothing a host saved comes through here.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const SATURDAY = 6;
/** The earliest the main day may be, so the Saturday after it is 39 to 45 days off: about six weeks. */
const AT_LEAST_DAYS = 39;

/* Day keys ("2026-12-12") as days counted in UTC, so no zone or clock change moves one. */
const dayNumber = (key: string): number => Math.round(Date.parse(`${key}T00:00:00Z`) / DAY_MS);
const dayKey = (day: number): string => new Date(day * DAY_MS).toISOString().slice(0, 10);

/** The samples' main day at this moment: a Saturday about six weeks on, by India's calendar. */
export function sampleMainDay(now: Date): string {
  const earliest = dayNumber(istDayKey(now)) + AT_LEAST_DAYS;
  const weekday = new Date(earliest * DAY_MS).getUTCDay();

  return dayKey(earliest + ((SATURDAY - weekday + 7) % 7));
}

/**
 * A sample with its dates moved to where they stand now: the main day on
 * sampleMainDay, every function as far from it as it was written. The same
 * event back when nothing moves, so moving twice is moving once.
 */
export function sampleOnItsDays(event: StoredEvent, now: Date): StoredEvent {
  const moved = dayNumber(sampleMainDay(now)) - dayNumber(event.draft.eventDate);

  if (moved === 0) {
    return event;
  }

  const move = (key: string): string => (key === "" ? key : dayKey(dayNumber(key) + moved));

  return {
    ...event,
    draft: {
      ...event.draft,
      eventDate: move(event.draft.eventDate),
      subEvents: event.draft.subEvents.map((entry) => ({ ...entry, date: move(entry.date) })),
    },
  };
}
