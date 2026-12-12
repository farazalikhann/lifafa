import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import type { NextConfig } from "next";

/**
 * The two keys the browser needs, and why this file is the place that checks.
 *
 * Both are read from client code (lib/supabase/client.ts), so Next inlines them
 * while webpack runs: `process.env.NEXT_PUBLIC_SUPABASE_URL` is replaced by a
 * string literal in the bundle, and the environment is never consulted again.
 * Setting them on the server afterwards changes nothing — the value a browser
 * sees was decided at build time and shipped.
 *
 * Which means a build without them does not fail. It succeeds. The lookup falls
 * through to webpack's `process` shim, whose `env` is an empty object, and the
 * bundle carries `undefined` where the URL should be. The deployment goes
 * green, /create serves its HTML, and then the first effect in hooks/useUser.ts
 * calls createClient(), throws "NEXT_PUBLIC_SUPABASE_URL is not set", and the
 * host is left with "Application error: a client-side exception has occurred".
 * Nothing in the build log, and nothing on the server, reports a problem.
 *
 * That is what shipped to production. next.config.ts is evaluated
 * before webpack starts and is the last point where a build missing these can
 * still be stopped, so it is stopped here — loudly, and while there is still a
 * log for someone to read.
 */
const REQUIRED_BROWSER_ENV = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
] as const;

/**
 * This deployment's public Vercel host, for lib/siteUrl.ts to build links on.
 *
 * Vercel describes each deployment in system variables that the server can
 * read and the browser cannot, since only NEXT_PUBLIC_ names reach client code.
 * So the host is picked here, while the build still has them, and passed on
 * through `env` below. Next inlines `env` into the server and browser bundles
 * alike, which is what keeps a server render and its hydration on one link.
 *
 * Production takes the project's production domain and never VERCEL_URL.
 * VERCEL_URL is the per-deployment address, and on this project it answers
 * with a redirect to Vercel's sign in page: Deployment Protection covers every
 * address except the production domain. An invite built on it would show a
 * guest a Vercel login. A preview takes its branch address, which is protected
 * too, but a preview is only opened by the host testing it.
 *
 * The same choice Next itself makes for metadataBase when none is given, in
 * next/dist/lib/metadata/resolvers/resolve-url.js. Empty off Vercel.
 */
function vercelHost(): string {
  switch (process.env.VERCEL_ENV) {
    case "production":
      return process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "";
    case "preview":
      return process.env.VERCEL_BRANCH_URL ?? process.env.VERCEL_URL ?? "";
    default:
      return "";
  }
}

/**
 * Lifafa's Meta Pixel. Not a secret: every page that loads the pixel shows it.
 */
const PRODUCTION_META_PIXEL_ID = "1827274688456437";

/**
 * The pixel id this build is given, for lib/metaPixel.ts. NEXT_PUBLIC_META_PIXEL_ID
 * when it is set; otherwise Lifafa's own on a Vercel production build and
 * nothing anywhere else, so a local or preview build sends Meta nothing
 * unless it is given an id. Passed on through `env` below, which Next inlines
 * over the value it would have read itself.
 */
function metaPixelId(): string {
  const configured = (process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "").trim();

  if (configured.length > 0) {
    return configured;
  }

  return process.env.VERCEL_ENV === "production" ? PRODUCTION_META_PIXEL_ID : "";
}

/** Whether a NEXT_PUBLIC_SITE_URL value names an http(s) address. */
function isSiteAddress(value: string): boolean {
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(value)
    ? value
    : `https://${value}`;

  try {
    const { protocol } = new URL(withScheme);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * The background music tracks this build can play: every
 * public/music/bgm/<id>.m4a that is there and not empty, by id, comma
 * separated, for lib/bgm.ts. Passed on through `env` below, so the server and
 * the browser agree on it, and decided here at build time: a track whose file
 * is missing is never offered or asked for, and its cards are silent.
 */
function bgmFiles(): string {
  const folder = join(process.cwd(), "public", "music", "bgm");

  try {
    return readdirSync(folder)
      .filter((name) => /^[a-z0-9][a-z0-9-]*\.m4a$/.test(name) && statSync(join(folder, name)).size > 0)
      .map((name) => name.slice(0, -".m4a".length))
      .sort()
      .join(",");
  } catch {
    /* No folder: no tracks yet. */
    return "";
  }
}

/** Seven days fresh, then thirty more shown while the browser checks for a newer copy. */
const PUBLIC_IMAGE_CACHE = "public, max-age=604800, stale-while-revalidate=2592000";

export default function nextConfig(phase: string): NextConfig {
  /*
    Production builds only.

    `next dev` is deliberately left alone, so a fresh clone still opens the
    editor before .env.local exists. `next start` is not a build: by then the
    values are either already inlined or already absent, and there is nothing
    left for a check to save.
  */
  if (phase === PHASE_PRODUCTION_BUILD) {
    const missing = REQUIRED_BROWSER_ENV.filter(
      (name) => (process.env[name] ?? "").length === 0,
    );

    if (missing.length > 0) {
      throw new Error(
        [
          `Cannot build: ${missing.join(" and ")} ${
            missing.length === 1 ? "is" : "are"
          } not set.`,
          "",
          "These are inlined into the browser bundle at build time, so a build",
          "without them completes and then fails in every visitor's browser.",
          "",
          "On Vercel: Project Settings -> Environment Variables, set for the",
          "environment being deployed and available to the Build step.",
          "Locally: copy .env.example to .env.local and fill it in.",
        ].join("\n"),
      );
    }

    /*
      Inlined like the keys above, so a value that is not an address would not
      fail here either. lib/siteUrl.ts would quietly skip it, and every invite
      link would be built on the fallback instead of the domain it names —
      which, since the fallback is now the live domain rather than the request's
      own host, is a failure that looks entirely healthy in production and shows
      up only on a preview deploy or a dev server.
    */
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "").trim();

    if (siteUrl.length > 0 && !isSiteAddress(siteUrl)) {
      throw new Error(
        [
          `Cannot build: NEXT_PUBLIC_SITE_URL is "${siteUrl}", which is not a web address.`,
          "",
          "Set it to the site's origin, for example https://example.com, or",
          "remove it to use this deployment's Vercel address.",
        ].join("\n"),
      );
    }

    /* Said in the build log, so which address a deployment uses is never a guess. */
    console.log(
      `[lifafa] Invite links: ${
        siteUrl.length > 0
          ? `${siteUrl} (NEXT_PUBLIC_SITE_URL)`
          : vercelHost().length > 0
            ? `https://${vercelHost()} (Vercel, ${process.env.VERCEL_ENV})`
            : "https://getlifafa.co.in (the fallback in lib/siteUrl.ts — nothing configured)"
      }`,
    );

    console.log(
      `[lifafa] Meta Pixel: ${metaPixelId().length > 0 ? metaPixelId() : "off (no id for this build)"}`,
    );

    console.log(
      `[lifafa] Background music: ${bgmFiles().length > 0 ? bgmFiles() : "no tracks in public/music/bgm, so every card is silent"}`,
    );
  }

  return {
    env: {
      LIFAFA_VERCEL_HOST: vercelHost(),
      NEXT_PUBLIC_META_PIXEL_ID: metaPixelId(),
      LIFAFA_BGM_FILES: bgmFiles(),
    },
    images: {
      /*
        Next's defaults, with 480 added. A picture a quarter of a phone's
        width wide, on the common 2x screen, otherwise jumps from 384 straight
        to 640 and downloads nearly twice what it shows: the landing page's
        hero is that picture, on the connection it can least afford.
      */
      imageSizes: [16, 32, 48, 64, 96, 128, 256, 384, 480],
    },
    async headers() {
      return [
        {
          /*
            EVERY PICTURE IN /public, KEPT A WEEK. Served with max-age=0, a
            guest opening their card again asked for every picture again,
            one round trip each on a phone's connection. Now a browser keeps
            them seven days and, for thirty days after that, shows the copy
            it has while it checks for a newer one. A picture changed under
            the same name reaches a returning visitor within that week.

            The optimized copies (/_next/image) take their lifetime from
            their source's, so they follow. Never /_next itself: its files
            carry a hash in their names and are kept a year. Films and
            sounds are left as they were.
          */
          source: "/:path((?!_next/).*\\.(?:webp|png|jpe?g|avif|gif|svg|ico))",
          headers: [{ key: "Cache-Control", value: PUBLIC_IMAGE_CACHE }],
        },
      ];
    },
  };
}
