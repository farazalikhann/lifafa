"use client";

import { useEffect } from "react";
import { purchase } from "@/lib/metaPixel";

/**
 * The ads' Purchase, on the page of something the server has just confirmed
 * paid: an invitation's dashboard, or a birthday wish's maker's page (with
 * `category` WISH_CONTENT). Drawn only with a payment lib/db/confirmedPayment.ts
 * found; lib/metaPixel.ts sends it once per payment id. Renders nothing.
 */
export default function MetaPurchase({
  paymentId,
  amountPaise,
  templateId,
  category,
}: {
  paymentId: string;
  amountPaise: number;
  templateId: string;
  /** content_category: a wish's "birthday_wish"; none for an invitation. */
  category?: string;
}): null {
  useEffect(() => {
    purchase({ paymentId, amountPaise, templateId, category });
  }, [paymentId, amountPaise, templateId, category]);

  return null;
}
