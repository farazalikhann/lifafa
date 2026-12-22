"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactElement } from "react";
import { useRouter } from "next/navigation";
import styles from "@/components/wish/editor/editor.module.css";
import { clarityEvent } from "@/lib/clarity";
import { createWishPaymentOrder, previewWishCoupon } from "@/lib/db/payments";
import { initiateCheckout, WISH_CONTENT } from "@/lib/metaPixel";
import { loadCheckoutScript } from "@/lib/razorpay/checkoutScript";
import type { RazorpayFailure } from "@/types/razorpay";

/** How long after Razorpay's success to wait for the webhook before saying it is late. */
const CONFIRM_GRACE_MS = 4000;

/** Set by a payment in this tab, read by WishOwnerView once the page shows the wish paid (wish_paid). */
export const WISH_PAID_FLAG = "lifafa:wish-paying:";

/** Paise as the wish page writes them: Rs 149, or Rs 134.10 after a code. */
export function wishRs(paise: number): string {
  return paise % 100 === 0 ? `Rs ${paise / 100}` : `Rs ${(paise / 100).toFixed(2)}`;
}

type Phase =
  | { kind: "idle" }
  | { kind: "starting" }
  | { kind: "open" }
  | { kind: "confirming" }
  | { kind: "pending" }
  | { kind: "dismissed" }
  | { kind: "failed"; message: string };

interface Applied {
  code: string;
  discountPaise: number;
  finalPaise: number;
}

/**
 * "Pay Rs 149 and share" on the maker's page for an unpaid wish, with
 * its coupon field: the invitation's PublishButton and CouponField, for a wish.
 *
 * IT NEVER MARKS ANYTHING PAID. createWishPaymentOrder makes the order (the
 * amount is the server's: WISH_PRICE_PAISE less the stored coupon), Razorpay
 * takes the money, and the webhook marks the wish paid. Razorpay's success
 * here only refreshes the page, which then shows the share box if the webhook
 * has landed. The CODE is sent, never a price.
 *
 * Clarity's wish_pay_click on the button, and the Meta Pixel's
 * InitiateCheckout (content_category "birthday_wish") once the order says what
 * the server will charge.
 */
export default function WishPayBox({
  wishId,
  pricePaise,
}: {
  wishId: string;
  /** WISH_PRICE_PAISE, for the label. The charge is the server's to work out. */
  pricePaise: number;
}): ReactElement {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [applied, setApplied] = useState<Applied | null>(null);
  const [code, setCode] = useState("");
  const [checking, setChecking] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);

  const busy = phase.kind === "starting" || phase.kind === "open";
  const decided = phase.kind === "confirming" || phase.kind === "pending";
  const price = wishRs(applied === null ? pricePaise : applied.finalPaise);

  const apply = async (event: FormEvent): Promise<void> => {
    event.preventDefault();

    if (checking || code.trim().length === 0) {
      return;
    }

    setChecking(true);
    setCouponError(null);

    try {
      const result = await previewWishCoupon(wishId, code);

      if (!result.ok) {
        setApplied(null);
        setCouponError(result.error);
        return;
      }

      setApplied({ code: result.code, discountPaise: result.discountPaise, finalPaise: result.finalPaise });
      setCode(result.code);
    } catch (cause: unknown) {
      console.error("[wish] could not check the code:", cause);
      setApplied(null);
      setCouponError("Could not check the code. Please try again.");
    } finally {
      setChecking(false);
    }
  };

  const pay = useCallback(async (): Promise<void> => {
    clarityEvent("wish_pay_click");
    setPhase({ kind: "starting" });

    let result: Awaited<ReturnType<typeof createWishPaymentOrder>>;

    try {
      result = await createWishPaymentOrder(wishId, applied?.code ?? null);
    } catch (cause: unknown) {
      console.error("[wish] could not start the payment:", cause);
      setPhase({ kind: "failed", message: "Could not start the payment. Check your internet and try again." });
      return;
    }

    if (!result.ok) {
      setPhase({ kind: "failed", message: result.error });
      return;
    }

    /* For the ads, at the amount the order charges: the server's, after any code. */
    initiateCheckout({ templateId: WISH_CONTENT, amountPaise: result.data.amount, category: WISH_CONTENT });

    try {
      await loadCheckoutScript();
    } catch {
      setPhase({ kind: "failed", message: "The payment window did not open. Check your internet and try again." });
      return;
    }

    const Checkout = window.Razorpay;

    if (Checkout === undefined) {
      setPhase({ kind: "failed", message: "The payment window did not open. Please try again." });
      return;
    }

    const order = result.data;
    const checkout = new Checkout({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      name: "Lifafa",
      description: "Birthday wish",
      image: `${window.location.origin}/android-chrome-512x512.png`,
      order_id: order.orderId,
      /* The maker's own details, so the receipt goes to them, as for an invitation. */
      prefill: {
        ...(order.hostEmail === null ? {} : { email: order.hostEmail }),
        ...(order.hostName === null ? {} : { name: order.hostName }),
      },
      readonly: { email: order.hostEmail !== null },
      theme: { color: "#b3134b" },
      handler: () => {
        /* A claim by this browser: the page is asked again, and the webhook decides. */
        try {
          window.sessionStorage.setItem(`${WISH_PAID_FLAG}${wishId}`, "1");
        } catch {
          /* Only the wish_paid event depends on it. */
        }

        setPhase({ kind: "confirming" });
        router.refresh();

        window.setTimeout(() => {
          if (mounted.current) {
            setPhase({ kind: "pending" });
          }
        }, CONFIRM_GRACE_MS);
      },
      modal: {
        ondismiss: () => setPhase({ kind: "dismissed" }),
      },
    });

    checkout.on("payment.failed", (failure: RazorpayFailure) => {
      const described = failure.error?.description;

      setPhase({
        kind: "failed",
        message:
          described !== undefined && described.length > 0
            ? `${described} No money was taken. You can try again.`
            : "The payment did not go through. No money was taken. You can try again.",
      });
    });

    setPhase({ kind: "open" });
    checkout.open();
  }, [applied, router, wishId]);

  const label =
    phase.kind === "starting"
      ? "Starting…"
      : phase.kind === "open"
        ? "Payment window is open"
        : phase.kind === "confirming"
          ? "Confirming…"
          : phase.kind === "dismissed" || phase.kind === "failed"
            ? `Try again · ${price}`
            : `Pay ${price} and share`;

  return (
    <section className={styles.pay} aria-label="Payment">
      {decided ? null : (
        <>
          <p className={styles.price}>
            <b>{price}</b>
            {applied === null ? null : <s>{wishRs(pricePaise)}</s>}
            <span lang="hi-Latn">ek baar, aur kuch nahi lagega</span>
          </p>

          <form className={styles.coupon} onSubmit={(event) => void apply(event)}>
            <label htmlFor={`wish-coupon-${wishId}`} className={styles.couponLabel}>
              Have a coupon code?
            </label>
            <div className={styles.couponRow}>
              <input
                id={`wish-coupon-${wishId}`}
                className={`${styles.in} ${styles.couponIn}`}
                name="coupon"
                type="text"
                value={code}
                onChange={(event) => {
                  setCode(event.target.value);
                  setCouponError(null);

                  /* An edit drops the applied code: the price shown and the code sent must agree. */
                  if (applied !== null) {
                    setApplied(null);
                  }
                }}
                disabled={busy}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={32}
                placeholder="Enter code"
                aria-invalid={couponError !== null}
                aria-describedby={couponError !== null ? `wish-coupon-${wishId}-error` : undefined}
              />
              {applied === null ? (
                <button
                  type="submit"
                  className={`${styles.btn} ${styles.alt} ${styles.couponBtn}`}
                  disabled={checking || busy || code.trim().length === 0}
                  aria-busy={checking}
                >
                  {checking ? "Checking…" : "Apply"}
                </button>
              ) : (
                <button
                  type="button"
                  className={`${styles.btn} ${styles.alt} ${styles.couponBtn}`}
                  disabled={busy}
                  onClick={() => {
                    setApplied(null);
                    setCode("");
                    setCouponError(null);
                  }}
                >
                  Remove
                </button>
              )}
            </div>
            {applied !== null ? (
              <p className={styles.couponOk} role="status">
                {applied.code} applied: {wishRs(applied.discountPaise)} off. You pay {wishRs(applied.finalPaise)}.
              </p>
            ) : null}
            {couponError !== null ? (
              <p id={`wish-coupon-${wishId}-error`} className={styles.error} role="alert">
                {couponError}
              </p>
            ) : null}
          </form>
        </>
      )}

      <button
        type="button"
        className={`${styles.btn} ${styles.payBtn}`}
        onClick={() => void pay()}
        disabled={busy || phase.kind === "confirming"}
        data-pay-button=""
      >
        {label}
      </button>

      {decided ? null : (
        <p className={styles.fine} lang="hi-Latn">
          Payment Razorpay se hota hai: UPI, card ya net banking. Pay karke tum{" "}
          <Link href="/terms" prefetch={false}>
            Terms
          </Link>{" "}
          aur{" "}
          <Link href="/refunds" prefetch={false}>
            Refund policy
          </Link>{" "}
          maante ho.
        </p>
      )}

      {phase.kind === "confirming" ? (
        <p className={styles.status} role="status">
          Payment received. Confirming…
        </p>
      ) : phase.kind === "pending" ? (
        <div>
          <p className={styles.status} role="status">
            Payment received. Confirming can take a few seconds.
          </p>
          <button type="button" className={styles.textBtn} onClick={() => router.refresh()}>
            Check again
          </button>
        </div>
      ) : phase.kind === "dismissed" ? (
        <p className={styles.status} role="status">
          Payment cancelled. No money was taken.
        </p>
      ) : phase.kind === "failed" ? (
        <p className={styles.error} role="alert">
          {phase.message}
        </p>
      ) : null}
    </section>
  );
}
