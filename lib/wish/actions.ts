"use server";

import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { generateInviteCode } from "@/lib/inviteCode";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isOwnPhotoFile, parseStoredWish, readStoredWish, WISH_PHOTO_BUCKET } from "@/lib/wish/stored";
import { WISH_LIMITS } from "@/lib/wish/wish";

/**
 * Saving a birthday wish: the editor's "Save karo aur link pao"
 * (components/wish/editor/WishEditor.tsx).
 *
 * 1. prepareWishPhotoUploads: one signed upload address per new photo, in the
 *    maker's own folder of the private wish-photos bucket. The browser sends
 *    the shrunk JPEG straight there; the file never passes through here.
 * 2. saveWish: the wish, held to the editor's limits (lib/wish/stored.ts),
 *    with every photo it names found in the maker's folder, written through
 *    RLS with the maker's own session (migration 0025). A new wish gets its
 *    code, the birthday person's /w/<code>.
 *
 * The service key is used for storage only, and only after the session has
 * said who is asking: the bucket has no public side and no policies, so
 * nobody reads or lists it any other way.
 */

/** The bucket's own limits, set when it is made. A 900 px JPEG is a few hundred kilobytes. */
const PHOTO_MAX_BYTES = 3 * 1024 * 1024;
const PHOTO_TYPES = ["image/jpeg"];
/** How long a new code is tried before giving up: a clash is about one in a billion. */
const CODE_TRIES = 4;
/** An unused photo older than this is deleted when its maker next saves. */
const OLD_PHOTO_MS = 24 * 60 * 60 * 1000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SIGN_IN = "Save karne ke liye pehle sign in karo.";
const FAILED = "Save nahi ho paya. Internet check karke dobara try karo.";

type AdminClient = ReturnType<typeof createAdminClient>;

export type PrepareWishPhotosResult =
  | { ok: true; uploads: { path: string; token: string }[] }
  | { ok: false; error: string; signIn?: true };

/** missingPhotos: a photo it names is not in the bucket (never sent, or swept a day after an unfinished save); send them again. */
export type SaveWishResult = { ok: true; id: string } | { ok: false; error: string; signIn?: true; missingPhotos?: true };

/** The signed-in maker's id, or null. getUser asks Supabase, so a forged cookie is not believed. */
async function makerId(): Promise<string | null> {
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();

    return data.user?.id ?? null;
  } catch {
    return null;
  }
}

/** Whether anyone is signed in here: the editor asks before it sends a maker to sign in. */
export async function wishSignedIn(): Promise<boolean> {
  return (await makerId()) !== null;
}

/** The bucket, made on first use, as the card music bucket is (app/admin/events/actions.ts). */
async function ensurePhotoBucket(admin: AdminClient): Promise<boolean> {
  const made = await admin.storage.createBucket(WISH_PHOTO_BUCKET, {
    public: false,
    fileSizeLimit: PHOTO_MAX_BYTES,
    allowedMimeTypes: PHOTO_TYPES,
  });

  if (made.error !== null && !/already exists/i.test(made.error.message)) {
    console.error("[wish] could not make the photo bucket:", made.error);
    return false;
  }

  return true;
}

/** Step 1: a signed address for each of `count` new photos. */
export async function prepareWishPhotoUploads(count: unknown): Promise<PrepareWishPhotosResult> {
  if (typeof count !== "number" || !Number.isInteger(count) || count < 1 || count > WISH_LIMITS.photos) {
    return { ok: false, error: FAILED };
  }

  const owner = await makerId();

  if (owner === null) {
    return { ok: false, error: SIGN_IN, signIn: true };
  }

  const storage = createAdminClient().storage;
  const uploads: { path: string; token: string }[] = [];

  try {
    for (let index = 0; index < count; index += 1) {
      const path = `${owner}/${randomUUID()}.jpg`;
      let { data, error } = await storage.from(WISH_PHOTO_BUCKET).createSignedUploadUrl(path);

      /* The first photo anywhere: make the private bucket, then once more. */
      if (error !== null && /not found/i.test(error.message)) {
        if (!(await ensurePhotoBucket(createAdminClient()))) {
          return { ok: false, error: FAILED };
        }

        ({ data, error } = await storage.from(WISH_PHOTO_BUCKET).createSignedUploadUrl(path));
      }

      if (error !== null || data === null) {
        console.error("[wish] could not sign a photo upload:", error);
        return { ok: false, error: FAILED };
      }

      uploads.push({ path: data.path, token: data.token });
    }
  } catch (cause: unknown) {
    console.error("[wish] photo uploads failed:", cause);
    return { ok: false, error: FAILED };
  }

  return { ok: true, uploads };
}

/** Whether every one of these files is in the bucket: a signed address is refused for a missing one. */
async function photosArrived(paths: string[]): Promise<boolean> {
  if (paths.length === 0) {
    return true;
  }

  const { data, error } = await createAdminClient().storage.from(WISH_PHOTO_BUCKET).createSignedUrls(paths, 60);

  if (error !== null || data === null) {
    console.error("[wish] could not check the photos:", error);
    return false;
  }

  return data.length === paths.length && data.every((entry) => entry.error === null && typeof entry.signedUrl === "string");
}

/**
 * Step 2: the wish itself. `id` is null for a new wish, or the wish being
 * edited, which RLS lets only its maker change.
 */
export async function saveWish(id: unknown, raw: unknown): Promise<SaveWishResult> {
  if (id !== null && (typeof id !== "string" || !UUID.test(id))) {
    return { ok: false, error: FAILED };
  }

  const owner = await makerId();

  if (owner === null) {
    return { ok: false, error: SIGN_IN, signIn: true };
  }

  const parsed = parseStoredWish(raw, owner);

  if (!parsed.ok) {
    return parsed;
  }

  const wish = parsed.wish;
  const files = wish.photos.map((photo) => photo.path).filter((path) => isOwnPhotoFile(path, owner));

  try {
    if (!(await photosArrived(files))) {
      return { ok: false, error: "Kuch photos upload nahi hui. Dobara try karo.", missingPhotos: true };
    }

    const supabase = await createClient();
    let savedId: string | null = null;

    if (id === null) {
      for (let attempt = 0; attempt < CODE_TRIES && savedId === null; attempt += 1) {
        const { data, error } = await supabase
          .from("wishes")
          .insert({ host_id: owner, code: generateInviteCode(), data: wish, birthday_date: wish.date })
          .select("id")
          .single();

        if (error === null && data !== null) {
          savedId = data.id;
        } else if (error?.code !== "23505") {
          console.error("[wish] could not add a wish:", error);
          return { ok: false, error: FAILED };
        }
      }
    } else {
      const { data, error } = await supabase
        .from("wishes")
        .update({ data: wish, birthday_date: wish.date })
        .eq("id", id)
        .select("id");

      if (error !== null) {
        console.error(`[wish] could not save wish ${id}:`, error);
        return { ok: false, error: FAILED };
      }

      if ((data ?? []).length !== 1) {
        return { ok: false, error: "Ye lifafa tumhare account mein nahi mila." };
      }

      savedId = id;
    }

    if (savedId === null) {
      return { ok: false, error: FAILED };
    }

    after(() => sweepUnusedPhotos(owner));

    return { ok: true, id: savedId };
  } catch (cause: unknown) {
    console.error("[wish] save failed:", cause);
    return { ok: false, error: FAILED };
  }
}

/**
 * Deletes a maker's photos that none of their wishes uses any more (a photo
 * taken out, or uploaded by a save that never finished), once a day old, so
 * an upload still on its way in another tab is never taken. Never throws.
 */
async function sweepUnusedPhotos(owner: string): Promise<void> {
  try {
    const supabase = await createClient();
    const { data: rows, error } = await supabase.from("wishes").select("data, host_id");

    if (error !== null || rows === null) {
      return;
    }

    const used = new Set(
      rows.flatMap((row) => readStoredWish(row.data, row.host_id)?.photos.map((photo) => photo.path) ?? []),
    );
    const storage = createAdminClient().storage.from(WISH_PHOTO_BUCKET);
    const { data: files } = await storage.list(owner, { limit: 1000 });
    const cutoff = Date.now() - OLD_PHOTO_MS;
    const unused = (files ?? [])
      .filter((file) => typeof file.created_at === "string" && Date.parse(file.created_at) < cutoff)
      .map((file) => `${owner}/${file.name}`)
      .filter((path) => isOwnPhotoFile(path, owner) && !used.has(path));

    if (unused.length > 0) {
      await storage.remove(unused);
    }
  } catch (cause: unknown) {
    console.error("[wish] could not sweep unused photos:", cause);
  }
}
