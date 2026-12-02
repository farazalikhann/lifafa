/**
 * Mulmul's pictures that are not cut out of black (templates/mulmul): the
 * cover and the hero, the opening film, and the haveli book with its right
 * page left blank for the pop-up to rise from.
 *
 *   node scripts/mulmul-art.mjs            all three
 *   node scripts/mulmul-art.mjs stills     the cover and the hero
 *   node scripts/mulmul-art.mjs film       opening-720.mp4
 *   node scripts/mulmul-art.mjs book       venue-book-blank.webp
 *
 * The cut-outs and the two cloth tiles are scripts/cut-flowers.mjs's
 * (`node scripts/cut-flowers.mjs mulmul`); run that first, since the blank
 * book is made from its venue-haveli-book.webp. Run by hand when a picture is
 * replaced: the output is committed. Uses the sharp inside Next.js and the
 * ffmpeg on the machine.
 *
 * THE COVER AND THE HERO ARE THE FILM'S OWN FIRST AND LAST FRAMES
 * (video-firstframe.jpg and video-lastframe.jpg, exact), at the film's 720
 * by 1280, so the film starts on the cover and ends on the hero with nothing
 * moving between them.
 *
 * THE FILM is H.264 (High, yuv420p), 720 wide, 25 fps, no sound, with its
 * index at the front (faststart) so a phone can start it before the whole
 * file is in. CRF 23 is 1.3 MB. A VP9 WebM was tried and is not clearly
 * smaller at the same quality (1.30 MB at SSIM 0.975 against H.264's 1.33 MB
 * at 0.977), so there is none.
 *
 * THE BLANK BOOK: the right page of venue-haveli-book.webp, inside the
 * quadrilateral PAGE below, is painted over with plain page. The page's own
 * colours round it are pulled in and pushed back out (a pull-push fill, on a
 * pyramid of halvings), so the blank keeps the paper's light and its shadow
 * by the gutter, with a faint grain over it. The card lays the pop-up (the
 * same picture, clipped to PAGE) over this and raises it.
 */
import sharp from "sharp";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const SOURCE = "D:/lifafa-ad/cards/mulmul/video";
const OUT = join("public", "decor", "mulmul");

/**
 * The right page, in venue-haveli-book.webp's pixels (840 by 621): the
 * gutter's top, the page's top right corner, its foot on the right, the
 * gutter's foot. A few pixels in from the page's own edges. Mirrored in
 * templates/mulmul/art.ts (BOOK_PAGE), as shares of the picture.
 */
const PAGE = [
  [478, 79],
  [803, 130],
  [757, 516],
  [338, 433],
];

async function stills() {
  for (const [file, name] of [
    ["video-firstframe.jpg", "cover"],
    ["video-lastframe.jpg", "hero"],
  ]) {
    const target = join(OUT, `${name}.webp`);
    const result = await sharp(join(SOURCE, file))
      .resize({ width: 720, kernel: "lanczos3" })
      .webp({ quality: 82, effort: 6 })
      .toFile(target);
    console.log(`${target}  ${result.width}x${result.height}  ${result.size} bytes`);
  }
}

function film() {
  const target = join(OUT, "opening-720.mp4");
  execFileSync(
    "ffmpeg",
    [
      "-v", "error", "-y",
      "-i", join(SOURCE, "opening.mp4"),
      "-an",
      "-vf", "scale=720:1280:flags=lanczos,format=yuv420p",
      "-c:v", "libx264", "-preset", "veryslow", "-crf", "23",
      "-profile:v", "high", "-level", "4.0",
      "-r", "25",
      "-movflags", "+faststart",
      target,
    ],
    { stdio: "inherit" },
  );
  console.log(`${target}  written`);
}

/** Whether a point is inside a polygon (even-odd). */
function inside(x, y, polygon) {
  let hit = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

async function book() {
  const { data, info } = await sharp(join(OUT, "venue-haveli-book.webp"))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;

  /* What is painted over, and what the paint is taken from: solid page within RING pixels outside it. */
  const RING = 10;
  const hole = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) hole[y * width + x] = inside(x + 0.5, y + 0.5, PAGE) ? 1 : 0;
  }
  const grown = (x, y) => {
    for (let dy = -RING; dy <= RING; dy += 1) {
      for (let dx = -RING; dx <= RING; dx += 1) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < width && ny < height && hole[ny * width + nx]) return true;
      }
    }
    return false;
  };

  /* Level 0: colour and weight. */
  let level = { width, height, rgb: new Float32Array(width * height * 3), weight: new Float32Array(width * height) };
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const pixel = y * width + x;
      const known = !hole[pixel] && data[pixel * 4 + 3] === 255 && grown(x, y);
      if (known) {
        level.weight[pixel] = 1;
        for (let c = 0; c < 3; c += 1) level.rgb[pixel * 3 + c] = data[pixel * 4 + c];
      }
    }
  }

  /* Pull: halve until one pixel, each the weighted mean of the four under it. */
  const pyramid = [level];
  while (level.width > 1 || level.height > 1) {
    const w = Math.max(1, Math.ceil(level.width / 2));
    const h = Math.max(1, Math.ceil(level.height / 2));
    const next = { width: w, height: h, rgb: new Float32Array(w * h * 3), weight: new Float32Array(w * h) };
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        let sum = 0;
        const colour = [0, 0, 0];
        for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
          const sx = Math.min(level.width - 1, x * 2 + dx);
          const sy = Math.min(level.height - 1, y * 2 + dy);
          const at = sy * level.width + sx;
          const weight = level.weight[at];
          sum += weight;
          for (let c = 0; c < 3; c += 1) colour[c] += level.rgb[at * 3 + c] * weight;
        }
        const at = y * w + x;
        next.weight[at] = Math.min(1, sum);
        if (sum > 0) for (let c = 0; c < 3; c += 1) next.rgb[at * 3 + c] = colour[c] / sum;
      }
    }
    pyramid.push(next);
    level = next;
  }

  /* Push: from the top down, each pixel filled from the level above as far as it lacks weight of its own. */
  for (let index = pyramid.length - 2; index >= 0; index -= 1) {
    const fine = pyramid[index];
    const coarse = pyramid[index + 1];
    for (let y = 0; y < fine.height; y += 1) {
      for (let x = 0; x < fine.width; x += 1) {
        const at = y * fine.width + x;
        const own = fine.weight[at];
        if (own >= 1) continue;
        /* Bilinear from the coarser level. */
        const cx = Math.min(coarse.width - 1, Math.max(0, (x + 0.5) / 2 - 0.5));
        const cy = Math.min(coarse.height - 1, Math.max(0, (y + 0.5) / 2 - 0.5));
        const x0 = Math.floor(cx);
        const y0 = Math.floor(cy);
        const x1 = Math.min(coarse.width - 1, x0 + 1);
        const y1 = Math.min(coarse.height - 1, y0 + 1);
        const fx = cx - x0;
        const fy = cy - y0;
        for (let c = 0; c < 3; c += 1) {
          const v =
            coarse.rgb[(y0 * coarse.width + x0) * 3 + c] * (1 - fx) * (1 - fy) +
            coarse.rgb[(y0 * coarse.width + x1) * 3 + c] * fx * (1 - fy) +
            coarse.rgb[(y1 * coarse.width + x0) * 3 + c] * (1 - fx) * fy +
            coarse.rgb[(y1 * coarse.width + x1) * 3 + c] * fx * fy;
          fine.rgb[at * 3 + c] = fine.rgb[at * 3 + c] * own + v * (1 - own);
        }
        fine.weight[at] = 1;
      }
    }
  }

  /* The blank, and a faint grain over it, the same on every run. */
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
  const out = Buffer.from(data);
  const filled = pyramid[0];
  for (let pixel = 0; pixel < width * height; pixel += 1) {
    if (!hole[pixel]) continue;
    const grain = random() * 3;
    for (let c = 0; c < 3; c += 1) out[pixel * 4 + c] = Math.max(0, Math.min(255, Math.round(filled.rgb[pixel * 3 + c] + grain)));
    /* The page's own edge keeps its own softness. */
    out[pixel * 4 + 3] = data[pixel * 4 + 3];
  }

  const target = join(OUT, "venue-book-blank.webp");
  const result = await sharp(out, { raw: { width, height, channels: 4 } })
    .webp({ quality: 86, alphaQuality: 100, effort: 6 })
    .toFile(target);
  console.log(`${target}  ${result.width}x${result.height}  ${result.size} bytes`);
}

const which = process.argv[2] ?? "all";
if (which === "all" || which === "stills") await stills();
if (which === "all" || which === "film") film();
if (which === "all" || which === "book") await book();
