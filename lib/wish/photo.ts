import { WISH_LIMITS } from "@/lib/wish/wish";

/**
 * A photo picked in the editor, shrunk in the browser to a JPEG no more than
 * 900 px on its longest side: a phone's 4 MB picture becomes a few hundred
 * kilobytes before anything is kept or sent. Browser only.
 *
 * The picture is turned the way it was taken: createImageBitmap and <img>
 * both read the camera's orientation by default. A transparent PNG goes onto
 * white, as JPEG has no transparency.
 */

const QUALITY = 0.85;

type Drawable = { source: CanvasImageSource; width: number; height: number; done: () => void };

async function decode(file: Blob): Promise<Drawable> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);

      return { source: bitmap, width: bitmap.width, height: bitmap.height, done: () => bitmap.close() };
    } catch {
      /* Some browsers decode a type here they cannot as a bitmap; try an image. */
    }
  }

  const url = URL.createObjectURL(file);
  const image = new Image();

  try {
    image.src = url;
    await image.decode();
  } catch (cause) {
    URL.revokeObjectURL(url);
    throw cause;
  }

  return { source: image, width: image.naturalWidth, height: image.naturalHeight, done: () => URL.revokeObjectURL(url) };
}

/** The shrunk JPEG; rejects when the file is not a picture this browser can open. */
export async function shrinkPhoto(file: Blob, side: number = WISH_LIMITS.photoSide): Promise<Blob> {
  const picture = await decode(file);

  try {
    if (picture.width === 0 || picture.height === 0) {
      throw new Error("empty picture");
    }

    const scale = Math.min(1, side / Math.max(picture.width, picture.height));
    const canvas = document.createElement("canvas");

    canvas.width = Math.max(1, Math.round(picture.width * scale));
    canvas.height = Math.max(1, Math.round(picture.height * scale));

    const context = canvas.getContext("2d");

    if (context === null) {
      throw new Error("no canvas");
    }

    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = "high";
    context.drawImage(picture.source, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY));

    /* Let go of the canvas's memory at once: a phone may be shrinking six of these. */
    canvas.width = 0;
    canvas.height = 0;

    if (blob === null) {
      throw new Error("no jpeg");
    }

    return blob;
  } finally {
    picture.done();
  }
}
