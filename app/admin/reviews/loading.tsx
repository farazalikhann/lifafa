import type { ReactElement } from "react";
import { LoadingRegion, SkeletonLine } from "@/components/admin/Feedback";

/** Shown while the reviews are read. */
export default function AdminReviewsLoading(): ReactElement {
  return (
    <LoadingRegion label="Loading reviews">
      <SkeletonLine className="h-6 w-32" />
      <SkeletonLine className="mt-2 h-4 w-80 max-w-full" />
      <SkeletonLine className="mt-4 h-28 w-full" />
      <SkeletonLine className="mt-2 h-28 w-full" />
      <SkeletonLine className="mt-2 h-28 w-full" />
    </LoadingRegion>
  );
}
