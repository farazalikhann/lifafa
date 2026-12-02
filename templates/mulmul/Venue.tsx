"use client";

import { useEffect, useState, type CSSProperties, type ReactElement } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { calendarPageText, directionsUrl, hasEventTime } from "@/lib/cardFormat";
import { ART, BOOK } from "@/templates/mulmul/art";
import styles from "@/templates/mulmul/mulmul.module.css";
import { mulmulCopy, type MulmulFonts } from "@/templates/mulmul/shared";
import { useEnter } from "@/templates/mulmul/useEnter";
import { useNear } from "@/templates/mulmul/useNear";
import type { CardLanguage } from "@/types/card";
import type { EventDraft } from "@/types/event";

/** How long the book is on screen before its haveli rises by itself. */
const RISE_AFTER_MS = 900;

/* A state, or the country, at the end of an address: not the city. */
const NOT_A_CITY =
  /^(india|भारत|andhra pradesh|arunachal pradesh|assam|bihar|chhattisgarh|goa|gujarat|haryana|himachal pradesh|jharkhand|karnataka|kerala|madhya pradesh|maharashtra|manipur|meghalaya|mizoram|nagaland|odisha|orissa|punjab|rajasthan|sikkim|tamil nadu|telangana|tripura|uttar pradesh|uttarakhand|west bengal|delhi ncr|ncr|jammu and kashmir|ladakh|puducherry|chandigarh|राजस्थान|उत्तर प्रदेश|महाराष्ट्र|गुजरात|पंजाब|हरियाणा|बिहार|मध्य प्रदेश|कर्नाटक|केरल|तमिलनाडु|तेलंगाना|पश्चिम बंगाल|उत्तराखंड|हिमाचल प्रदेश|झारखंड|छत्तीसगढ़|ओडिशा|असम|गोवा)$/i;

/**
 * The city, read off the end of the address: there is no field for it. The
 * last part of the address that is not a PIN code, a state or the country:
 * "Civil Lines, Jaipur 302006" is Jaipur. Null when the address has only one
 * part, which is then a street or a place, not a city.
 */
export function cityOf(address: string): string | null {
  const parts = address
    .split(/[,\n]/)
    .map((part) =>
      part
        .replace(/\b\d{3}\s?\d{3}\b/g, "")
        .replace(/[-–\s]+$/g, "")
        .trim(),
    )
    .filter((part) => part.length > 0 && !/^\d+$/.test(part));

  while (parts.length > 1 && NOT_A_CITY.test(parts[parts.length - 1])) {
    parts.pop();
  }

  return parts.length > 1 ? parts[parts.length - 1] : null;
}

/**
 * The venue, in an open book whose right page holds a paper-cut haveli.
 *
 * THE POP-UP starts lying flat on its page and rises to stand (turned about
 * the page's foot, in 3D) when the guest taps "Open the haveli", or by
 * itself once the book has been on screen a moment. It is the book's own
 * picture cut to the right page (BOOK.page) and laid over the same book with
 * that page left blank (venue-book-blank.webp), so as it lies down the plain
 * page is under it.
 *
 * THE LEFT PAGE has the venue's name, its city, the date and the time,
 * written in a box turned and slanted as the page lies. Under the book, the
 * address and "Open in Maps", which goes where the card's own directions go
 * (directionsUrl: the host's Maps link or pin first, then the words).
 *
 * On blush mulmul, the whole width of the page; the cloth is only applied
 * once the section is a screen away (useNear). Under reduced motion the
 * haveli stands from the start.
 *
 * Left out when the host has named no venue and given no address.
 */
export default function MulmulVenue({
  draft,
  language,
  fonts,
}: {
  draft: EventDraft;
  language: CardLanguage;
  fonts: MulmulFonts;
}): ReactElement | null {
  const { ref, entered } = useEnter<HTMLElement>();
  const near = useNear<HTMLDivElement>();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [risen, setRisen] = useState<boolean>(false);
  const up = risen || reducedMotion;

  useEffect(() => {
    if (!entered || up) {
      return;
    }

    const timer = window.setTimeout(() => setRisen(true), RISE_AFTER_MS);

    return () => window.clearTimeout(timer);
  }, [entered, up]);

  const name = draft.venueName.trim();
  const address = draft.venueAddress.trim();

  if (name.length === 0 && address.length === 0) {
    return null;
  }

  const copy = mulmulCopy(language);
  const maps = directionsUrl(draft.venueName, draft.venueAddress, draft.venueMapsLink);
  const city = cityOf(address);
  const page = calendarPageText(draft.eventDate, draft.eventTime, language);
  const time = page?.time !== null && page !== null && hasEventTime(draft.eventTime) ? page.time : null;
  /* With no name, the address is what the page says. */
  const title = name.length > 0 ? name : address;
  const titleLength = Array.from(title).length;
  const fit = titleLength > 40 ? 0.68 : titleLength > 26 ? 0.8 : titleLength > 16 ? 0.9 : 1;

  const { leftPage } = BOOK;
  const geometry = {
    "--mm-page": `polygon(${BOOK.page.map(([x, y]) => `${(x * 100).toFixed(2)}% ${(y * 100).toFixed(2)}%`).join(", ")})`,
    "--mm-hinge": `${BOOK.hinge.x * 100}% ${BOOK.hinge.y * 100}%`,
  } as CSSProperties;

  return (
    <div ref={near.ref} className={`${styles.blush} ${near.near ? styles.blushArt : ""}`}>
      <section ref={ref} className={`${styles.section} ${entered ? styles.revealIn : ""}`}>
        <h2 className={`${styles.reveal} ${styles.heading}`} style={fonts.heading}>
          {copy.venue}
        </h2>

        <div
          className={`${styles.reveal} ${styles.book} ${up ? styles.bookUp : ""}`}
          style={{ ...geometry, transitionDelay: "120ms" }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ART.bookBlank}
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            draggable={false}
            className={styles.bookPicture}
          />
          <div aria-hidden="true" className={styles.popup}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ART.book}
              alt=""
              loading="lazy"
              decoding="async"
              draggable={false}
              className={styles.bookPicture}
            />
          </div>

          <div
            className={styles.leftPage}
            style={
              {
                left: `${leftPage.x * 100}%`,
                top: `${leftPage.y * 100}%`,
                width: `${leftPage.width * 100}%`,
                height: `${leftPage.height * 100}%`,
                "--mm-turn": `${leftPage.turn}deg`,
                "--mm-slant": `${leftPage.slant}deg`,
              } as CSSProperties
            }
          >
            <p className={styles.leftName} style={{ ...fonts.heading, "--mm-fit": String(fit) } as CSSProperties}>
              {title}
            </p>
            {city !== null && name.length > 0 ? (
              <p className={styles.leftCity} style={fonts.heading}>
                {city}
              </p>
            ) : null}
            {page !== null ? (
              <>
                <span aria-hidden="true" className={styles.leftRule} />
                <p className={styles.leftWhen} style={fonts.body}>
                  {page.day} {page.month} {page.year}
                  {time !== null ? (
                    <>
                      <br />
                      {time}
                    </>
                  ) : null}
                </p>
              </>
            ) : null}
          </div>

          {up ? null : (
            <button
              type="button"
              className={styles.bookTap}
              aria-label={copy.openHaveli}
              onClick={() => setRisen(true)}
            />
          )}
        </div>

        <div className={`${styles.reveal} flex flex-col items-center gap-3`} style={{ transitionDelay: "240ms" }}>
          {/* Faded once the haveli stands, its place kept, so nothing under it moves. */}
          {reducedMotion ? null : (
            <button
              type="button"
              className={styles.ghost}
              style={{
                ...fonts.heading,
                opacity: up ? 0 : 1,
                pointerEvents: up ? "none" : undefined,
                transition: "opacity 400ms ease-out",
              }}
              tabIndex={up ? -1 : undefined}
              aria-hidden={up ? true : undefined}
              onClick={() => setRisen(true)}
            >
              {copy.openHaveli}
            </button>
          )}
          {name.length > 0 && address.length > 0 ? (
            <p className={styles.address} style={fonts.body}>
              {address}
            </p>
          ) : null}
          {maps !== null ? (
            <a href={maps} target="_blank" rel="noopener noreferrer" className={styles.button} style={fonts.heading}>
              {copy.openInMaps}
            </a>
          ) : null}
        </div>
      </section>
    </div>
  );
}
