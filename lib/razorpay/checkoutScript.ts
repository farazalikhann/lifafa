/**
 * Razorpay's checkout, loaded from Razorpay's own domain: the only supported
 * way to open a checkout, and the reason no browser SDK package is added (a
 * wrapper on npm would still fetch this same file at runtime).
 *
 * Shared by the invitation's Publish button (components/dashboard/PublishButton.tsx)
 * and the birthday wish's Pay button (components/wish/editor/WishPayBox.tsx).
 * Browser only: it is called from a tap.
 */
const CHECKOUT_SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";

/**
 * Loads checkout.js once per page, whatever asks for it.
 *
 * Module scope, not component state: a host who dismisses a checkout and opens
 * another should not download the script twice, and two buttons on one page
 * should not race to append two tags. The promise is the cache — a second
 * caller during the first load awaits the same one.
 *
 * Reset to null on failure, so a load that failed because the network was down
 * for a moment can be retried rather than cached as broken forever.
 */
let scriptPromise: Promise<void> | null = null;

export function loadCheckoutScript(): Promise<void> {
  if (window.Razorpay !== undefined) {
    return Promise.resolve();
  }

  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = CHECKOUT_SCRIPT;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error("Could not load the payment window."));
    };
    document.body.append(script);
  });

  return scriptPromise;
}
