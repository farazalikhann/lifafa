import type { ReactElement } from "react";
import { PageHeading } from "@/components/admin/AdminShell";
import CouponForm from "@/components/admin/CouponForm";
import CouponsTable from "@/components/admin/CouponsTable";
import { ErrorNotice } from "@/components/admin/Feedback";
import { requireAdminSession } from "@/lib/admin/auth";
import { listCoupons, listPersonalCoupons } from "@/lib/admin/coupons";

/**
 * Coupon and affiliate codes. Create, list, switch off.
 *
 * No delete, deliberately — see the note on setCouponActive. A deactivated code
 * keeps its row and the payments that name it stay explainable.
 */
export const dynamic = "force-dynamic";

export default async function AdminCouponsPage(): Promise<ReactElement> {
  /*
    Before any query runs, and independently of middleware.ts — see the note in
    lib/admin/auth.ts on why the gate is checked twice.
  */
  await requireAdminSession();
  const [result, personal] = await Promise.all([listCoupons(), listPersonalCoupons()]);

  return (
    <>
      <PageHeading
        title="Coupons"
        description="Discount and affiliate codes. A use is counted only when a payment is captured."
      />

      <div className="mt-6">
        <CouponForm />
      </div>

      <section className="mt-8">
        <h2 className="text-sm font-semibold tracking-wide text-zinc-500 uppercase">
          All codes
        </h2>

        <div className="mt-3">
          {result.ok ? (
            <CouponsTable coupons={result.data} />
          ) : (
            <ErrorNotice message={result.error} />
          )}
        </div>
      </section>

      {/*
        The personal 16% codes, one per account, made at its first sign-in
        (lib/coupons/personal.ts), each with the account it is for.
      */}
      <section className="mt-8">
        <h2 className="text-sm font-semibold tracking-wide text-zinc-500 uppercase">
          Personal sign-in codes
        </h2>
        <p className="mt-1 text-sm text-zinc-500">
          16% off one wedding card, for one hour after an account first signs in. Only that account can use its code.
          {personal.ok && personal.data.total > personal.data.coupons.length
            ? ` Showing the newest ${personal.data.coupons.length} of ${personal.data.total}.`
            : ""}
        </p>

        <div className="mt-3">
          {personal.ok ? (
            <CouponsTable
              coupons={personal.data.coupons}
              empty={{
                title: "No personal codes yet.",
                hint: "One is made the first time an account signs in.",
              }}
            />
          ) : (
            <ErrorNotice message={personal.error} />
          )}
        </div>
      </section>
    </>
  );
}
