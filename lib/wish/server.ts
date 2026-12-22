import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isOwnPhotoFile, readStoredWish, WISH_PHOTO_BUCKET, wishFromStored, type StoredWish } from "@/lib/wish/stored";
import type { WishData } from "@/lib/wish/wish";

/**
 * Reading saved wishes, on the server: the maker's own through RLS (their
 * page and the editor), and the birthday person's by code with the service
 * key (/w/<code>), which decides there who may see it.
 *
 * Server only: lib/supabase/admin.ts refuses to load in a browser.
 */

export interface SavedWish {
  id: string;
  hostId: string;
  code: string;
  isPaid: boolean;
  updatedAt: string;
  stored: StoredWish;
}

/** How long a photo's signed address works: long enough for a page left open over a birthday. */
const PHOTO_URL_SECONDS = 7 * 24 * 60 * 60;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const COLUMNS = "id, host_id, code, data, is_paid, updated_at";

type Row = { id: string; host_id: string; code: string; data: unknown; is_paid: boolean; updated_at: string };

function savedWish(row: Row | null): SavedWish | null {
  if (row === null) {
    return null;
  }

  const stored = readStoredWish(row.data, row.host_id);

  return stored === null
    ? null
    : { id: row.id, hostId: row.host_id, code: row.code, isPaid: row.is_paid, updatedAt: row.updated_at, stored };
}

/** The signed-in maker's id, or null. */
export async function currentMakerId(): Promise<string | null> {
  try {
    const { data } = await (await createClient()).auth.getUser();

    return data.user?.id ?? null;
  } catch {
    return null;
  }
}

/** One of the signed-in maker's own wishes; null when there is none with this id, or it is someone else's. */
export async function ownWish(id: string): Promise<SavedWish | null> {
  if (!UUID.test(id)) {
    return null;
  }

  const { data, error } = await (await createClient()).from("wishes").select(COLUMNS).eq("id", id).maybeSingle();

  if (error !== null) {
    console.error(`[wish] could not read wish ${id}:`, error);
    return null;
  }

  return savedWish(data);
}

/** The wish behind a /w/<code>, whoever is asking. The page decides whether to show it. */
export async function wishByCode(code: string): Promise<SavedWish | null> {
  const { data, error } = await createAdminClient().from("wishes").select(COLUMNS).eq("code", code).maybeSingle();

  if (error !== null) {
    console.error("[wish] could not read a wish by code:", error);
    return null;
  }

  return savedWish(data);
}

/** A signed address for each of this wish's own photo files, by path. A photo that is not there has none. */
export async function wishPhotoUrls(wish: SavedWish): Promise<Map<string, string>> {
  const paths = wish.stored.photos.map((photo) => photo.path).filter((path) => isOwnPhotoFile(path, wish.hostId));
  const urls = new Map<string, string>();

  if (paths.length === 0) {
    return urls;
  }

  try {
    const { data, error } = await createAdminClient()
      .storage.from(WISH_PHOTO_BUCKET)
      .createSignedUrls(paths, PHOTO_URL_SECONDS);

    if (error !== null) {
      console.error(`[wish] could not sign the photos of wish ${wish.id}:`, error);
    }

    for (const entry of data ?? []) {
      if (entry.error === null && entry.path !== null && typeof entry.signedUrl === "string") {
        urls.set(entry.path, entry.signedUrl);
      }
    }
  } catch (cause: unknown) {
    console.error(`[wish] could not sign the photos of wish ${wish.id}:`, cause);
  }

  return urls;
}

/** The saved wish, ready to play: its photos at their signed addresses. */
export async function playableWish(wish: SavedWish): Promise<WishData> {
  const urls = await wishPhotoUrls(wish);

  return wishFromStored(wish.stored, (path) => urls.get(path) ?? null);
}

/** The newest replies the owner's page lists; one more is read, to say there are older ones. */
const REPLIES_SHOWN = 50;

/**
 * The replies to one of the signed-in maker's own wishes, newest first, read
 * through RLS with their session (migration 0028): someone else's wish gives
 * none. Null when they could not be read, as before 0028 is run.
 */
export async function wishReplies(
  wishId: string,
): Promise<{ replies: { id: string; reaction: string | null; message: string | null; createdAt: string }[]; more: boolean } | null> {
  if (!UUID.test(wishId)) {
    return null;
  }

  const { data, error } = await (await createClient())
    .from("wish_replies")
    .select("id, reaction, message, created_at")
    .eq("wish_id", wishId)
    .order("created_at", { ascending: false })
    .limit(REPLIES_SHOWN + 1);

  if (error !== null) {
    console.error(`[wish] could not read the replies to wish ${wishId}:`, error);
    return null;
  }

  return {
    replies: data.slice(0, REPLIES_SHOWN).map((row) => ({ id: row.id, reaction: row.reaction, message: row.message, createdAt: row.created_at })),
    more: data.length > REPLIES_SHOWN,
  };
}
