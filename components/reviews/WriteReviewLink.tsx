"use client";

import Link from "next/link";
import type { ReactElement, ReactNode } from "react";
import { clarityEvent } from "@/lib/clarity";

/**
 * "Write a review": to the form on /reviews, sending Clarity's
 * review_write_click on the way. The home page links to "/reviews#write";
 * /reviews itself to "#write", a jump down the same page.
 */
export default function WriteReviewLink({
  href,
  className,
  children,
}: {
  href: "/reviews#write" | "#write";
  className: string;
  children: ReactNode;
}): ReactElement {
  const onClick = (): void => clarityEvent("review_write_click");

  if (href === "#write") {
    return (
      <a href={href} className={className} onClick={onClick}>
        {children}
      </a>
    );
  }

  return (
    <Link href={href} prefetch={false} className={className} onClick={onClick}>
      {children}
    </Link>
  );
}
