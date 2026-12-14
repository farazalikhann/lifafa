/**
 * Chandni Mahal's pictures that are not cut out of black (templates/chandni-mahal):
 * the cover and the hero, the opening film, and the three night scenes
 * drawn whole (the jharokha, the lake palace and the closing fireworks).
 *
 *   node scripts/chandni-mahal-art.mjs            all of them
 *   node scripts/chandni-mahal-art.mjs stills     the cover and the hero
 *   node scripts/chandni-mahal-art.mjs film       opening-720.mp4
 *   node scripts/chandni-mahal-art.mjs scenes     jharokha, venue-lake, closing
 *   node scripts/chandni-mahal-art.mjs lights     prints where the arch's fairy lights are (for art.ts)
 *
 * The cut-outs and the night tile are scripts/cut-flowers.mjs's
 * (`node scripts/cut-flowers.mjs chandni-mahal`); `lights` reads its arch.webp,
 * so run that first. Run by hand when a picture is replaced: the output is
 * committed. Uses the sharp inside Next.js and the ffmpeg on the machine.
 *
 * THE COVER AND THE HERO ARE THE FILM'S OWN FIRST AND LAST FRAMES, taken
 * from the film as it came (1080 by 1920) and drawn at 720 by 1280, the
 * film's own frame at the size it is published, so it starts on the closed
 * gates and ends on the open ones with nothing moving between them. The two
 * stills made beside the film (01-cover-gates.png, 11-gates-open.png) are
 * framed a little tighter, so they are not used.
 *
 * THE FILM is H.264 (High, yuv420p), 720 wide, 25 fps, no sound, with its
 * index at the front (faststart) so a phone can start it before the whole
 * file is in.
 *
 * THE SCENES are photographs used whole, sized to twice the widest they are
 * shown (30rem) and no larger than they came. The jharokha is cut in to the
 * balcony, so its plain cream panel, where the hosts' note is written, is
 * half the picture's width (see JHAROKHA in templates/chandni-mahal/art.ts).
 */
import sharp from "sharp";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SOURCE = "D:/lifafa-ad/cards/chandni-mahal";
const OUT = join("public", "decor", "chandni-mahal");

/** The jharokha's crop, in 05-jharokha.png's pixels (1856 by 2304): the balcony, its panel in the middle. */
export const JHAROKHA_CROP = { left: 557, top: 346, width: 891, height: 1451 };

function frame(at, target) {
  const args =
    at === "first"
      ? ["-i", join(SOURCE, "opening.mp4"), "-vf", "select=eq(n\\,0)", "-frames:v", "1"]
      : ["-sseof", "-0.2", "-i", join(SOURCE, "opening.mp4"), "-update", "1"];
  execFileSync("ffmpeg", ["-v", "error", "-y", ...args, target], { stdio: "inherit" });
}

async function stills() {
  mkdirSync(OUT, { recursive: true });
  const work = join(tmpdir(), "chandni-mahal-frames");
  rmSync(work, { recursive: true, force: true });
  mkdirSync(work, { recursive: true });

  for (const [at, name] of [
    ["first", "cover"],
    ["last", "hero"],
  ]) {
    const still = join(work, `${at}.png`);
    frame(at, still);
    const target = join(OUT, `${name}.webp`);
    const result = await sharp(still)
      .resize({ width: 720, height: 1280, kernel: "lanczos3" })
      .webp({ quality: 80, effort: 6 })
      .toFile(target);
    console.log(`${target}  ${result.width}x${result.height}  ${result.size} bytes`);
  }

  rmSync(work, { recursive: true, force: true });
}

function film() {
  mkdirSync(OUT, { recursive: true });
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

const SCENES = [
  { name: "jharokha", file: "05-jharokha.png", crop: JHAROKHA_CROP, width: 860, quality: 74 },
  { name: "venue-lake", file: "07-venue-lake.png", width: 860, quality: 72 },
  { name: "closing", file: "08-closing.png", width: 720, quality: 74 },
];

async function scenes() {
  mkdirSync(OUT, { recursive: true });
  for (const scene of SCENES) {
    let picture = sharp(join(SOURCE, scene.file)).removeAlpha();
    if (scene.crop) picture = picture.extract(scene.crop);
    const target = join(OUT, `${scene.name}.webp`);
    const result = await picture
      .resize({ width: scene.width, kernel: "lanczos3", withoutEnlargement: true })
      .webp({ quality: scene.quality, effort: 6 })
      .toFile(target);
    console.log(`${target}  ${result.width}x${result.height}  ${result.size} bytes`);
  }
}

/**
 * The arch's fairy lights: the brightest small points down its two pillars
 * and round its scallops, as shares of the picture, at most COUNT and at
 * least SPACING apart. Printed for templates/chandni-mahal/art.ts, where the
 * twinkles are laid over them.
 */
async function lights() {
  const COUNT = 14;
  const SPACING = 0.06;
  const { data, info } = await sharp(join(OUT, "arch.webp")).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const points = [];
  for (let y = 2; y < height - 2; y += 1) {
    for (let x = 2; x < width - 2; x += 1) {
      const at = (y * width + x) * 4;
      if (data[at + 3] < 250) continue;
      const lum = 0.299 * data[at] + 0.587 * data[at + 1] + 0.114 * data[at + 2];
      if (lum < 245) continue;
      /* A point, not a lit surface: darker a few pixels out on most sides. */
      let darker = 0;
      for (const [dx, dy] of [[-4, 0], [4, 0], [0, -4], [0, 4], [-3, -3], [3, 3], [-3, 3], [3, -3]]) {
        const near = ((y + dy) * width + (x + dx)) * 4;
        const l = 0.299 * data[near] + 0.587 * data[near + 1] + 0.114 * data[near + 2];
        if (l < lum - 40) darker += 1;
      }
      if (darker >= 6) points.push({ x: x / width, y: y / height, lum });
    }
  }
  points.sort((a, b) => b.lum - a.lum);
  const chosen = [];
  for (const point of points) {
    if (chosen.every((other) => Math.hypot(other.x - point.x, (other.y - point.y) * (height / width)) >= SPACING)) {
      chosen.push(point);
    }
    if (chosen.length >= COUNT) break;
  }
  chosen.sort((a, b) => a.y - b.y || a.x - b.x);
  console.log(`${points.length} candidate points; chosen ${chosen.length}:`);
  console.log(JSON.stringify(chosen.map((p) => [Number(p.x.toFixed(3)), Number(p.y.toFixed(3))])));
}

const which = process.argv[2] ?? "all";
if (which === "all" || which === "stills") await stills();
if (which === "all" || which === "film") film();
if (which === "all" || which === "scenes") await scenes();
if (which === "lights") await lights();
