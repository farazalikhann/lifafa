"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type ReactElement,
} from "react";
import Logo from "@/components/Logo";
import WishPlayer from "@/components/wish/WishPlayer";
import MiniPreview from "@/components/wish/editor/MiniPreview";
import styles from "@/components/wish/editor/editor.module.css";
import { usePageHidden } from "@/components/wish/hooks";
import { WishMusicPlayer } from "@/components/wish/music";
import { clarityEvent } from "@/lib/clarity";
import { formatPriceRs, WISH_PRICE_PAISE } from "@/lib/pricing";
import { prepareWishPhotoUploads, saveWish, wishSignedIn } from "@/lib/wish/actions";
import {
  clearDraft,
  deletePhotos,
  draftFromStored,
  draftKey,
  getPhoto,
  isSamplePhoto,
  putPhoto,
  readDraft,
  sampleDraft,
  wishFromDraft,
  writeDraft,
  type DraftPhoto,
  type WishDraft,
} from "@/lib/wish/draft";
import { shrinkPhoto } from "@/lib/wish/photo";
import { samplePhotoSrc } from "@/lib/wish/sample";
import { WISH_PHOTO_BUCKET, type StoredWish } from "@/lib/wish/stored";
import {
  LETTER_TEMPLATES,
  WISH_LIMITS,
  WISH_MUSIC,
  WISH_MUSIC_IDS,
  WISH_REASON_IDEAS,
  WISH_THEME_IDS,
  WISH_THEMES,
  type LetterTemplateId,
  type WishData,
  type WishMusicId,
} from "@/lib/wish/wish";

/** A saved wish opened for editing, read on the server (app/wishes/create/page.tsx). */
export interface WishEditSource {
  id: string;
  updatedAt: string;
  stored: StoredWish;
  /** A signed address for each of its photo files, by path. */
  photoUrls: Record<string, string>;
}

const STEPS = ["1 Name", "2 Look and music", "3 Photos", "4 Reasons", "5 Letter"] as const;
const LAST_STEP = STEPS.length - 1;
const TEMPLATES: readonly { id: LetterTemplateId; label: string }[] = [
  { id: "hing", label: "Hinglish" },
  { id: "eng", label: "English" },
  { id: "shayari", label: "Shayari" },
];
/** "Listen" plays this long, then stops by itself. */
const LISTEN_MS = 8000;
/** The draft is kept this long after the last change (and at once when the page is hidden). */
const KEEP_MS = 250;
const FAILED = "Could not save. Check your internet and try again.";

function newPhotoId(): string {
  try {
    return `p-${crypto.randomUUID()}`;
  } catch {
    return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  }
}

/** A photo added in this browser, as opposed to a drawn sample or one already in the saved wish. */
function isLocalPhoto(photo: DraftPhoto): boolean {
  return !isSamplePhoto(photo.id) && !photo.id.startsWith("saved:");
}

/**
 * /wishes/create: the birthday wish editor. Five steps (name, look and
 * music, photos, reasons, letter) beside a small phone showing the first
 * screen, "Preview" for the whole wish as the birthday person will see it,
 * and "Save and get the link". Buttons, labels and messages are English; the
 * helper notes are Hinglish (lang="hi-Latn"), as is the wish itself.
 *
 * NO SIGN-IN TO START. The draft is kept in this browser as it is typed
 * (lib/wish/draft.ts): a reload, or a trip out of Instagram's browser to read
 * the sign-in code, loses nothing. A new wish starts as the sample, Ayesha's
 * 21st from Rehan; the first photo added takes the samples' place.
 *
 * SAVING. Signed out, the maker goes to sign in and comes back here with
 * ?save=1, and the save carries on by itself. The photos go straight from
 * this browser to storage (lib/wish/actions.ts), then the wish is saved and
 * the maker lands on its page, /wishes/<id>.
 *
 * The form's fields wait for the draft (a quiet outline until then), so the
 * server's page and the first paint agree.
 */
export default function WishEditor({
  edit,
  resumeSave,
}: {
  /** The saved wish being changed; null for a new one. */
  edit: WishEditSource | null;
  /** Back from signing in to save (?save=1): save as soon as the draft is back. */
  resumeSave: boolean;
}): ReactElement {
  const router = useRouter();
  const key = draftKey(edit?.id ?? null);
  const [draft, setDraft] = useState<WishDraft | null>(null);
  /* Whether the draft came from this browser (not the sample or the saved wish): only then is a save resumed. */
  const restored = useRef(false);
  const latest = useRef<WishDraft | null>(null);
  /* Where each photo can be seen: an address made for its picture here, or the saved wish's signed one. */
  const [srcs, setSrcs] = useState<Record<string, string>>({});
  /* This session's pictures, so a browser that keeps nothing can still upload what was picked. */
  const blobs = useRef(new Map<string, Blob>());
  const objectUrls = useRef<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [photoNote, setPhotoNote] = useState<string | null>(null);
  const [forgetful, setForgetful] = useState(false);
  const [preview, setPreview] = useState(false);
  const openedFrom = useRef<HTMLElement | null>(null);
  const [listening, setListening] = useState<WishMusicId | null>(null);
  const music = useRef<WishMusicPlayer | null>(null);
  const listenTimer = useRef<number | undefined>(undefined);
  const hidden = usePageHidden();
  const [busy, setBusy] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const saving = useRef(false);
  /* Saved, or on the way to sign in: nothing is kept after this. */
  const done = useRef(false);
  const resumed = useRef(false);
  const cardRef = useRef<HTMLElement>(null);

  latest.current = draft;

  const objectUrl = useCallback((blob: Blob): string => {
    const url = URL.createObjectURL(blob);

    objectUrls.current.push(url);
    return url;
  }, []);

  useEffect(() => {
    const urls = objectUrls.current;

    return () => {
      for (const url of urls) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  /* The draft: this browser's, the saved wish (unchanged since this browser's was made), or the sample. */
  useEffect(() => {
    let live = true;
    const kept = readDraft(key);
    let start: WishDraft;

    if (edit === null) {
      restored.current = kept !== null && kept.wishId === null;
      start = restored.current && kept !== null ? kept : sampleDraft();
    } else {
      restored.current = kept !== null && kept.wishId === edit.id && kept.baseUpdatedAt === edit.updatedAt;
      start = restored.current && kept !== null ? kept : draftFromStored(edit.id, edit.updatedAt, edit.stored);
    }

    void (async () => {
      const found: Record<string, string> = {};
      const photos: DraftPhoto[] = [];
      let lost = 0;

      for (const photo of start.photos) {
        const saved = photo.path === null ? undefined : edit?.photoUrls[photo.path];

        if (isSamplePhoto(photo.id)) {
          photos.push(photo);
        } else if (photo.id.startsWith("saved:") && saved !== undefined) {
          found[photo.id] = saved;
          photos.push(photo);
        } else {
          const blob = await getPhoto(photo.id);

          if (blob === null) {
            lost += 1;
          } else {
            blobs.current.set(photo.id, blob);
            found[photo.id] = objectUrl(blob);
            photos.push(photo);
          }
        }
      }

      if (!live) {
        return;
      }

      setSrcs(found);
      setDraft({ ...start, photos });

      if (lost > 0) {
        setPhotoNote(
          lost === 1
            ? "One photo is missing from this browser. Please add it again."
            : `${lost} photos are missing from this browser. Please add them again.`,
        );
      }
    })();

    return () => {
      live = false;
    };
    /* Once: the page is made afresh for another wish. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    clarityEvent("wish_editor_open");
  }, []);

  /* Kept as it changes, and at once when the page is hidden (Instagram to the mail app, and back). */
  useEffect(() => {
    if (draft === null || done.current) {
      return;
    }

    const timer = window.setTimeout(() => {
      if (!done.current && !writeDraft(key, draft)) {
        setForgetful(true);
      }
    }, KEEP_MS);

    return () => window.clearTimeout(timer);
  }, [draft, key]);

  useEffect(() => {
    const keep = (): void => {
      if (!done.current && latest.current !== null) {
        writeDraft(key, latest.current);
      }
    };
    const onVisibility = (): void => {
      if (document.visibilityState === "hidden") {
        keep();
      }
    };

    window.addEventListener("pagehide", keep);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.removeEventListener("pagehide", keep);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [key]);

  const update = useCallback((change: Partial<WishDraft> | ((current: WishDraft) => WishDraft)) => {
    setDraft((current) => (current === null ? current : typeof change === "function" ? change(current) : { ...current, ...change }));
  }, []);

  /* ── Music: "Listen" ───────────────────────────────────────────────── */

  const stopListening = useCallback(() => {
    window.clearTimeout(listenTimer.current);
    music.current?.stop();
    setListening(null);
  }, []);

  const listen = (id: WishMusicId): void => {
    if (listening === id) {
      stopListening();
      return;
    }

    window.clearTimeout(listenTimer.current);
    music.current ??= new WishMusicPlayer();
    /* Started inside the tap, which is what lets a phone play it. */
    music.current.start(id);
    setListening(id);
    listenTimer.current = window.setTimeout(stopListening, LISTEN_MS);
  };

  useEffect(() => {
    if (hidden) {
      stopListening();
    }
  }, [hidden, stopListening]);

  useEffect(
    () => () => {
      window.clearTimeout(listenTimer.current);
      music.current?.dispose();
    },
    [],
  );

  /* ── Steps ───────────────────────────────────────────────────────── */

  const goStep = useCallback(
    (step: number) => {
      update({ step: Math.max(0, Math.min(LAST_STEP, step)) });

      /* The new step from its top, when the form's top has gone above the screen (a phone, after "Next"). */
      const card = cardRef.current;

      if (card !== null && card.getBoundingClientRect().top < 0) {
        card.scrollIntoView({ block: "start" });
      }
    },
    [update],
  );

  /* ── Photos ──────────────────────────────────────────────────────── */

  const addPhotos = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const input = event.currentTarget;
    const files = Array.from(input.files ?? []);

    input.value = "";

    if (files.length === 0 || latest.current === null) {
      return;
    }

    setAdding(true);
    setPhotoNote(null);

    /* The first photo of their own takes the samples' place. */
    const samples = latest.current.photos.filter((photo) => isSamplePhoto(photo.id));
    const room = WISH_LIMITS.photos - (latest.current.photos.length - samples.length);
    let failed = 0;

    if (samples.length > 0) {
      update((current) => ({ ...current, photos: current.photos.filter((photo) => !isSamplePhoto(photo.id)) }));
    }

    for (const file of files.slice(0, Math.max(0, room))) {
      try {
        const blob = await shrinkPhoto(file);
        const id = newPhotoId();

        blobs.current.set(id, blob);

        if (!(await putPhoto(id, blob))) {
          setForgetful(true);
        }

        const src = objectUrl(blob);

        setSrcs((current) => ({ ...current, [id]: src }));
        update((current) => ({
          ...current,
          photos: [...current.photos, { id, caption: "", path: null }].slice(0, WISH_LIMITS.photos),
        }));
      } catch {
        failed += 1;
      }
    }

    setAdding(false);

    if (failed > 0) {
      setPhotoNote(failed === 1 ? "One photo could not be opened. Choose another one." : `${failed} photos could not be opened. Choose other photos.`);
    } else if (files.length > room) {
      setPhotoNote(`You can add up to ${WISH_LIMITS.photos} photos.`);
    }
  };

  const removePhoto = (photo: DraftPhoto): void => {
    update((current) => ({ ...current, photos: current.photos.filter((each) => each.id !== photo.id) }));

    if (isLocalPhoto(photo)) {
      blobs.current.delete(photo.id);
      void deletePhotos([photo.id]);
    }
  };

  const photoSrc = useCallback((photo: DraftPhoto): string | null => samplePhotoSrc(photo.id) ?? srcs[photo.id] ?? null, [srcs]);

  /* ── Preview ─────────────────────────────────────────────────────── */

  const previewWish = useMemo((): WishData | null => {
    if (draft === null) {
      return null;
    }

    const age = Number(draft.age);

    return {
      to: draft.to.trim(),
      from: draft.from.trim(),
      age: draft.age !== "" && Number.isInteger(age) && age >= 1 && age <= 120 ? age : null,
      date: /^\d{4}-\d{2}-\d{2}$/.test(draft.date) ? draft.date : null,
      theme: draft.theme,
      music: draft.music,
      photos: draft.photos.flatMap((photo) => {
        const src = photoSrc(photo);

        return src === null ? [] : [{ src, caption: photo.caption.trim() }];
      }),
      reasons: draft.reasons,
      letter: draft.letter,
    };
  }, [draft, photoSrc]);

  const openPreview = (): void => {
    clarityEvent("wish_preview_click");
    stopListening();
    openedFrom.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setPreview(true);
  };

  const closePreview = useCallback(() => {
    setPreview(false);
    window.setTimeout(() => openedFrom.current?.focus({ preventScroll: true }), 0);
  }, []);

  /* The page under the preview stays where it is. */
  useEffect(() => {
    if (!preview) {
      return;
    }

    const before = document.documentElement.style.overflow;

    document.documentElement.style.overflow = "hidden";

    return () => {
      document.documentElement.style.overflow = before;
    };
  }, [preview]);

  /* ── Saving ──────────────────────────────────────────────────────── */

  const toSignIn = useCallback(
    (current: WishDraft) => {
      done.current = true;
      writeDraft(key, current);
      setBusy("Taking you to sign in…");

      const back = `/wishes/create?save=1${edit === null ? "" : `&edit=${edit.id}`}`;

      window.location.assign(`/login?redirectTo=${encodeURIComponent(back)}`);
    },
    [edit, key],
  );

  /** Each photo picked here and not yet sent, sent: the draft with their places in storage. */
  const uploadPhotos = useCallback(
    async (current: WishDraft): Promise<{ ok: true; draft: WishDraft } | { ok: false; error: string; signIn?: true }> => {
      const pending = current.photos.filter((photo) => isLocalPhoto(photo) && photo.path === null);

      if (pending.length === 0) {
        return { ok: true, draft: current };
      }

      const pictures: Blob[] = [];

      for (const photo of pending) {
        const blob = blobs.current.get(photo.id) ?? (await getPhoto(photo.id));

        if (blob === null) {
          return { ok: false, error: "A photo is missing from this browser. Remove it and add it again (step 3)." };
        }

        pictures.push(blob);
      }

      setBusy("Uploading photos…");

      const prepared = await prepareWishPhotoUploads(pending.length);

      if (!prepared.ok) {
        return prepared;
      }

      const { createClient } = await import("@/lib/supabase/client");
      const bucket = createClient().storage.from(WISH_PHOTO_BUCKET);
      let next = current;

      for (let index = 0; index < pending.length; index += 1) {
        const { path, token } = prepared.uploads[index];

        setBusy(`Uploading photos (${index + 1}/${pending.length})…`);

        const { error } = await bucket.uploadToSignedUrl(path, token, pictures[index], {
          contentType: "image/jpeg",
          upsert: false,
        });

        if (error !== null) {
          console.error("[wish] photo upload failed:", error);
          return { ok: false, error: "A photo did not upload. Check your internet and try again." };
        }

        const id = pending[index].id;
        const placed = (photo: DraftPhoto): DraftPhoto => (photo.id === id ? { ...photo, path } : photo);

        next = { ...next, photos: next.photos.map(placed) };
        /* Kept at once: a save tried again later does not send this one twice. */
        update((each) => ({ ...each, photos: each.photos.map(placed) }));
        writeDraft(key, next);
      }

      return { ok: true, draft: next };
    },
    [key, update],
  );

  const save = useCallback(
    async (auto: boolean) => {
      const current = latest.current;

      if (current === null || saving.current) {
        return;
      }

      /* The words first, before anyone is sent to sign in for a wish that cannot be saved. */
      const words = wishFromDraft({ ...current, photos: [] });

      if (!words.ok) {
        setSaveError(words.error);
        goStep(words.step);
        return;
      }

      saving.current = true;
      setSaveError(null);
      setBusy("One moment…");
      stopListening();

      let leaving = false;

      try {
        if (!(await wishSignedIn())) {
          if (auto) {
            setSaveError("You are not signed in yet. Tap the button again to save.");
          } else {
            leaving = true;
            toSignIn(current);
          }
          return;
        }

        let sent = await uploadPhotos(current);

        for (let attempt = 0; attempt < 2; attempt += 1) {
          if (!sent.ok) {
            if (sent.signIn === true && !auto) {
              leaving = true;
              toSignIn(current);
            } else {
              setSaveError(sent.error);
            }
            return;
          }

          const wish = wishFromDraft(sent.draft);

          if (!wish.ok) {
            setSaveError(wish.error);
            goStep(wish.step);
            return;
          }

          setBusy("Saving…");

          const result = await saveWish(edit?.id ?? null, wish.wish);

          if (result.ok) {
            clarityEvent("wish_saved");
            done.current = true;
            leaving = true;
            clearDraft(key);
            void deletePhotos(sent.draft.photos.filter(isLocalPhoto).map((photo) => photo.id));
            setBusy("Saved. Opening your wish…");
            router.replace(`/wishes/${result.id}?saved=1`);
            return;
          }

          if (result.signIn === true && !auto) {
            leaving = true;
            toSignIn(current);
            return;
          }

          if (result.missingPhotos !== true || attempt > 0) {
            setSaveError(result.error);
            return;
          }

          /* A photo sent before is gone (a save left unfinished for a day): send this browser's again, once. */
          const unsent = (photo: DraftPhoto): DraftPhoto => (isLocalPhoto(photo) ? { ...photo, path: null } : photo);

          update((each) => ({ ...each, photos: each.photos.map(unsent) }));
          sent = await uploadPhotos({ ...sent.draft, photos: sent.draft.photos.map(unsent) });
        }
      } catch (cause: unknown) {
        console.error("[wish] save failed:", cause);
        setSaveError(FAILED);
      } finally {
        if (!leaving) {
          saving.current = false;
          setBusy(null);
        }
      }
    },
    [edit, goStep, key, router, stopListening, toSignIn, update, uploadPhotos],
  );

  /* Back from signing in: the address loses ?save=1 (a reload does not save twice), then the save goes on. */
  useEffect(() => {
    if (draft === null || !resumeSave || resumed.current) {
      return;
    }

    resumed.current = true;

    try {
      const url = new URL(window.location.href);

      url.searchParams.delete("save");
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}`);
    } catch {
      /* The address stays; the save still goes on once. */
    }

    if (restored.current) {
      void save(true);
    } else {
      setSaveError(
        edit === null
          ? "Your draft is not in this browser. Fill in the wish again, then tap Save."
          : "You are signed in. Make your changes and tap Save.",
      );
    }
  }, [draft, resumeSave, save, edit]);

  /* ── The page ────────────────────────────────────────────────────── */

  const step = draft?.step ?? 0;
  const theme = draft?.theme ?? "gulab";
  const locked = busy !== null;

  return (
    <div className={styles.page}>
      <div inert={preview} aria-hidden={preview ? true : undefined}>
        <header className={styles.top}>
          <nav className={styles.topNav} aria-label="Lifafa">
            <Link href="/" className={styles.logo} aria-label="Lifafa home">
              <Logo />
            </Link>
          </nav>
          <h1>{edit === null ? "Make a birthday wish, send it as one link" : "Edit your birthday wish"}</h1>
          <p lang="hi-Latn">
            {edit === null
              ? "Form bharo, music chuno, aur dekho unko kya dikhega."
              : "Badlav karke dobara save karo. Link wahi rahega."}
          </p>
        </header>

        <main className={styles.wrap}>
          <section ref={cardRef} className={styles.card} aria-label="Make a birthday wish" data-clarity-mask="true">
            {draft === null ? (
              <div className={styles.skeleton} role="status" aria-label="Loading">
                <i />
                <i />
                <i />
                <i />
              </div>
            ) : (
              <>
                <div className={styles.steps} role="group" aria-label="Steps">
                  {STEPS.map((label, index) => (
                    <button
                      key={label}
                      type="button"
                      aria-current={index === step ? "step" : undefined}
                      disabled={locked}
                      onClick={() => goStep(index)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <fieldset className={styles.fieldset} disabled={locked}>
                  <legend className={styles.srOnly}>{STEPS[step]}</legend>

                  {step === 0 ? (
                    <div className={styles.step}>
                      <h2>Whose birthday is it?</h2>
                      <p className={styles.lead} lang="hi-Latn">Naam wahi likho jo tum unhe bulate ho.</p>
                      <div className={styles.two}>
                        <div>
                          <label className={styles.label} htmlFor="wish-to">
                            Their name
                          </label>
                          <input
                            id="wish-to"
                            className={styles.in}
                            maxLength={WISH_LIMITS.name}
                            autoComplete="off"
                            value={draft.to}
                            onChange={(event) => update({ to: event.target.value })}
                          />
                        </div>
                        <div>
                          <label className={styles.label} htmlFor="wish-from">
                            Your name
                          </label>
                          <input
                            id="wish-from"
                            className={styles.in}
                            maxLength={WISH_LIMITS.name}
                            autoComplete="given-name"
                            value={draft.from}
                            onChange={(event) => update({ from: event.target.value })}
                          />
                        </div>
                        <div>
                          <label className={styles.label} htmlFor="wish-age">
                            Age they are turning (optional)
                          </label>
                          <input
                            id="wish-age"
                            className={styles.in}
                            inputMode="numeric"
                            maxLength={3}
                            autoComplete="off"
                            value={draft.age}
                            onChange={(event) => update({ age: event.target.value.replace(/\D/g, "") })}
                          />
                        </div>
                        <div>
                          <label className={styles.label} htmlFor="wish-date">
                            Birthday date (optional)
                          </label>
                          <input
                            id="wish-date"
                            className={styles.in}
                            type="date"
                            min="2000-01-01"
                            max="2100-12-31"
                            value={draft.date}
                            onChange={(event) => update({ date: event.target.value })}
                          />
                        </div>
                      </div>
                      <p className={styles.note} lang="hi-Latn">
                        Date doge to page us din raat 12 baje (India time) tak band rahega, pehle kholne pe countdown
                        dikhega.
                      </p>
                    </div>
                  ) : step === 1 ? (
                    <div className={styles.step}>
                      <h2>Choose a look and music</h2>
                      <p className={styles.lead} lang="hi-Latn">Page ka rang aur background music. Listen daba ke sun lo.</p>
                      <fieldset className={styles.fieldset}>
                        <legend className={styles.srOnly}>Look</legend>
                        <div className={styles.pick}>
                          {WISH_THEME_IDS.map((id) => {
                            const t = WISH_THEMES[id];

                            return (
                              <label key={id} className={`${styles.opt} ${draft.theme === id ? styles.optOn : ""}`}>
                                <input
                                  type="radio"
                                  name="wish-theme"
                                  value={id}
                                  checked={draft.theme === id}
                                  onChange={() => update({ theme: id })}
                                />
                                <span
                                  className={styles.sw}
                                  style={{ background: `radial-gradient(circle at 50% 30%, ${t.pb2}, ${t.pb})` } as CSSProperties}
                                  aria-hidden="true"
                                >
                                  <b style={{ background: t.pa }} />
                                  <b style={{ background: t.ps }} />
                                </span>
                                {t.name}
                              </label>
                            );
                          })}
                        </div>
                      </fieldset>
                      <fieldset className={`${styles.fieldset} ${styles.gap}`}>
                        <legend className={styles.label}>Music</legend>
                        <div className={styles.pick}>
                          {WISH_MUSIC_IDS.map((id) => (
                            <label key={id} className={`${styles.opt} ${draft.music === id ? styles.optOn : ""}`}>
                              <input
                                type="radio"
                                name="wish-music"
                                value={id}
                                checked={draft.music === id}
                                onChange={() => update({ music: id })}
                              />
                              {WISH_MUSIC[id].name}
                              <small lang="hi-Latn">{WISH_MUSIC[id].description}</small>
                              <button
                                type="button"
                                className={styles.play}
                                aria-pressed={listening === id}
                                aria-label={`${WISH_MUSIC[id].name}: ${listening === id ? "Stop" : "Listen"}`}
                                onClick={(event) => {
                                  event.preventDefault();
                                  listen(id);
                                }}
                              >
                                {listening === id ? "Stop" : "Listen"}
                              </button>
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    </div>
                  ) : step === 2 ? (
                    <div className={styles.step}>
                      <h2>Add photos</h2>
                      <p className={styles.lead} lang="hi-Latn">6 photos tak. Har photo ek taara banegi jise wo tap karke kholenge.</p>
                      <label
                        className={`${styles.drop} ${draft.photos.filter((photo) => !isSamplePhoto(photo.id)).length >= WISH_LIMITS.photos ? styles.dropOff : ""}`}
                      >
                        {adding ? "Getting the photos ready…" : "Choose photos"}
                        <small>
                          {draft.photos.filter((photo) => !isSamplePhoto(photo.id)).length} / {WISH_LIMITS.photos}
                        </small>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          disabled={adding || draft.photos.filter((photo) => !isSamplePhoto(photo.id)).length >= WISH_LIMITS.photos}
                          onChange={(event) => void addPhotos(event)}
                        />
                      </label>
                      <p className={styles.error} role="status">
                        {photoNote ?? ""}
                      </p>
                      <div className={styles.ph}>
                        {draft.photos.length === 0 ? (
                          <p className={styles.note} lang="hi-Latn">Abhi koi photo nahi. Photos ke bina yaadon wala part skip ho jayega.</p>
                        ) : (
                          draft.photos.map((photo, index) => (
                            <div key={photo.id} className={styles.phi}>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={photoSrc(photo) ?? undefined} alt="" />
                              <input
                                className={styles.in}
                                maxLength={WISH_LIMITS.caption}
                                placeholder="Caption"
                                aria-label={`Caption ${index + 1}`}
                                value={photo.caption}
                                onChange={(event) => {
                                  const caption = event.target.value;

                                  update((current) => ({
                                    ...current,
                                    photos: current.photos.map((each) => (each.id === photo.id ? { ...each, caption } : each)),
                                  }));
                                }}
                              />
                              <button type="button" className={styles.x} aria-label={`Remove photo ${index + 1}`} onClick={() => removePhoto(photo)}>
                                ×
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  ) : step === 3 ? (
                    <div className={styles.step}>
                      <h2>Why are they special to you?</h2>
                      <p className={styles.lead} lang="hi-Latn">5 wajah tak. Har wajah ek lantern mein jayegi.</p>
                      <div className={styles.rs}>
                        {draft.reasons.map((reason, index) => (
                          <div key={index} className={styles.rsi}>
                            <input
                              className={styles.in}
                              maxLength={WISH_LIMITS.reason}
                              placeholder={`Reason ${index + 1}`}
                              aria-label={`Reason ${index + 1}`}
                              value={reason}
                              onChange={(event) => {
                                const text = event.target.value;

                                update((current) => ({
                                  ...current,
                                  reasons: current.reasons.map((each, at) => (at === index ? text : each)),
                                }));
                              }}
                            />
                            <button
                              type="button"
                              className={styles.ghost}
                              aria-label={`Reason ${index + 1}: suggest one`}
                              onClick={() =>
                                update((current) => {
                                  const pool = WISH_REASON_IDEAS.filter((idea) => !current.reasons.includes(idea));
                                  const idea = pool[Math.floor(Math.random() * pool.length)] ?? WISH_REASON_IDEAS[0];

                                  return { ...current, reasons: current.reasons.map((each, at) => (at === index ? idea : each)) };
                                })
                              }
                            >
                              Suggest
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className={styles.step}>
                      <h2>Write your letter</h2>
                      <p className={styles.lead} lang="hi-Latn">Ye khat lifafe mein band hoke jayega. Shuru karne ke liye ek template le lo.</p>
                      <div className={styles.tpl} role="group" aria-label="Template">
                        {TEMPLATES.map((template) => (
                          <button
                            key={template.id}
                            type="button"
                            onClick={() => update((current) => ({ ...current, letter: LETTER_TEMPLATES[template.id](current.to.trim() || "jaan") }))}
                          >
                            {template.label}
                          </button>
                        ))}
                      </div>
                      <textarea
                        className={`${styles.in} ${styles.letter}`}
                        maxLength={WISH_LIMITS.letter}
                        aria-label="Letter"
                        aria-describedby="wish-letter-count"
                        value={draft.letter}
                        onChange={(event) => update({ letter: event.target.value })}
                      />
                      <div id="wish-letter-count" className={styles.cnt}>
                        {draft.letter.length} / {WISH_LIMITS.letter}
                      </div>
                    </div>
                  )}

                  <div className={styles.nav}>
                    <button type="button" className={`${styles.btn} ${styles.alt} ${step === 0 ? styles.hide : ""}`} onClick={() => goStep(step - 1)}>
                      Back
                    </button>
                    {step < LAST_STEP ? (
                      <button type="button" className={`${styles.btn} ${styles.alt} ${styles.grow}`} onClick={() => goStep(step + 1)}>
                        Next
                      </button>
                    ) : null}
                    <button type="button" className={`${styles.btn} ${step < LAST_STEP ? styles.alt : ""} ${styles.grow} ${styles.wide}`} onClick={openPreview}>
                      Preview
                    </button>
                  </div>
                </fieldset>

                <div className={styles.save}>
                  <button type="button" className={styles.btn} disabled={locked} onClick={() => {
                    clarityEvent("wish_save_click");
                    void save(false);
                  }}>
                    {edit === null ? "Save and get the link" : "Save changes"}
                  </button>
                  <p className={styles.status} role="status">
                    {busy ?? ""}
                  </p>
                  {saveError !== null ? (
                    <p className={styles.error} role="alert">
                      {saveError}
                    </p>
                  ) : null}
                  {forgetful ? (
                    <p className={styles.note} lang="hi-Latn">
                      Ye browser draft yaad nahi rakh pa raha. Page band karne se pehle save kar lo.
                    </p>
                  ) : null}
                </div>

                {edit === null ? <p className={styles.sample} lang="hi-Latn">Sample naam, photos aur text bhare hain, apne daal do.</p> : null}
              </>
            )}
          </section>

          <aside className={styles.side} aria-label="Preview">
            <MiniPreview to={draft?.to ?? ""} theme={theme} music={draft?.music ?? "lori"} />
            <button type="button" className={styles.btn} disabled={draft === null} onClick={openPreview}>
              See the full preview
            </button>
            <p className={styles.how} lang="hi-Latn">
              <b>Save ke baad:</b> tumhe ek private link milega. {formatPriceRs(WISH_PRICE_PAISE)} ke payment ke baad wo
              link WhatsApp pe bhej sakte ho, aur wahi khulega jo preview mein dikha.
            </p>
          </aside>
        </main>
      </div>

      {preview && previewWish !== null ? (
        <div data-clarity-mask="true">
          <WishPlayer wish={previewWish} onClose={closePreview} replyNote="Ye sirf preview hai, jawab kahin nahi gaya." />
        </div>
      ) : null}
    </div>
  );
}
