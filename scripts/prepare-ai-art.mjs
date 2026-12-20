/**
 * Makes the AI Collection's phone-size art: public/ai/<design>/frame.webp.
 *
 *   node scripts/prepare-ai-art.mjs <raw folder> [design ...]
 *
 * The raw folder holds one folder a design with its frame.png (9:16, as it
 * was made; kept out of the repo). Each is saved 1080 pixels wide and under
 * 200 KB: it is the first thing a guest's phone waits for. Art with a fine
 * weave all over it (linen, silk) does not fit at a good quality, and is
 * softened just enough to: a weave a phone cannot show costs more than the
 * embroidery on it. Uses the sharp that ships inside Next.js, as the other
 * scripts here do.
 */
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "ai");
const WIDTH = 1080;
const MOST_BYTES = 200 * 1000;

const [raw, ...only] = process.argv.slice(2);

if (raw === undefined) {
  throw new Error("Usage: node scripts/prepare-ai-art.mjs <raw folder> [design ...]");
}

const designs = readdirSync(raw, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && existsSync(join(raw, entry.name, "frame.png")))
  .map((entry) => entry.name)
  .filter((id) => only.length === 0 || only.includes(id));

/** How much the art is softened, least first, and the qualities tried at each. */
const SOFTNESS = [0, 0.6, 0.75, 0.9, 1.1];
const QUALITIES = [80, 74, 68, 62];

async function fitted(file) {
  const sized = await sharp(file).resize({ width: WIDTH }).png().toBuffer();

  for (const soft of SOFTNESS) {
    const art = soft === 0 ? sized : await sharp(sized).blur(soft).png().toBuffer();

    for (const quality of QUALITIES) {
      const saved = await sharp(art).webp({ quality, effort: 6, smartSubsample: true }).toBuffer();

      if (saved.length <= MOST_BYTES) {
        return { saved, soft, quality };
      }
    }
  }

  throw new Error(`${file} does not fit in ${MOST_BYTES} bytes.`);
}

await Promise.all(
  designs.map(async (id) => {
    const { saved, soft, quality } = await fitted(join(raw, id, "frame.png"));

    mkdirSync(join(OUT, id), { recursive: true });
    writeFileSync(join(OUT, id, "frame.webp"), saved);
    console.log(`${id}: ${Math.round(saved.length / 1000)} KB, quality ${quality}, softened ${soft}`);
  }),
);
