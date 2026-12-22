import type { Metadata } from "next";
import type { ReactElement } from "react";
import Link from "next/link";
import PaperTheme from "@/components/theme/PaperTheme";
import Logo from "@/components/Logo";

export const metadata: Metadata = {
  title: "Birthday wishes · Lifafa",
  description: "Animated birthday wishes, sent as one private link, are coming to Lifafa.",
  /* A placeholder for now: not for search engines. */
  robots: { index: false, follow: false },
};

/**
 * /wishes: where "Apna lifafa banao" leads from the birthday wish demo, until
 * there is a way to make one. Drawn like the not-found page.
 */
export default function WishesPage(): ReactElement {
  return (
    <PaperTheme preloadStrips={false}>
      <main className="relative flex min-h-screen flex-col">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[60vh]"
          style={{
            background: "radial-gradient(ellipse 70% 50% at 50% 0%, var(--lifafa-bloom), transparent 70%)",
          }}
        />

        <header className="relative z-10 px-5 py-6 sm:px-8">
          <Link
            href="/"
            className="inline-flex items-center rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--lifafa-marigold)]"
          >
            <Logo />
          </Link>
        </header>

        <div className="relative z-10 flex flex-1 items-start justify-center px-5 pt-6 pb-16 sm:items-center sm:pt-0">
          <div className="w-full max-w-[440px]">
            <p className="text-[0.6875rem] tracking-[0.26em] text-[var(--lifafa-muted)] uppercase">Birthday wishes</p>
            <h1 className="mt-3 font-[family-name:var(--font-display)] text-[2rem] leading-[1.15] font-semibold tracking-[-0.02em] text-balance text-[var(--lifafa-cream)]">
              Birthday wishes are coming soon.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[var(--lifafa-muted)]">
              Soon you will be able to make an animated birthday wish with your photos, the reasons they matter
              to you and a letter, and send it as one private link.
            </p>
            <Link
              href="/"
              className="mt-8 inline-flex min-h-11 items-center rounded-full bg-[var(--lifafa-marigold)] px-6 text-sm font-semibold text-[var(--lifafa-ink)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--lifafa-marigold)]"
            >
              Back to Lifafa
            </Link>
          </div>
        </div>
      </main>
    </PaperTheme>
  );
}
