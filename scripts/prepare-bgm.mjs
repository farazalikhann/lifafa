/**
 * Makes a background music track for the card library (lib/bgm.ts) out of a
 * downloaded recording.
 *
 *   node scripts/prepare-bgm.mjs <recording.mp3|.wav> <id> [--source <url>] [--from <s>] [--length <s>]
 *
 *   <id>         one of the library's ids in lib/bgm.ts, such as royal-shehnai
 *   --source     where the recording and its licence came from, written into
 *                lib/bgm.ts as the track's `source`: a web address, or a line
 *                such as 'Pixabay, <artist>, "<title>", track <number>'
 *                (one line, at most 200 characters)
 *   --from       where in the recording the loop starts, in seconds (default 0)
 *   --length     the loop's length, 60 to 120 seconds (default 90, or what
 *                the recording has, if less)
 *
 * Writes public/music/bgm/<id>.m4a:
 *
 *   TRIMMED to the length asked for, from --from.
 *   A SEAMLESS LOOP: the recording's next 2 seconds after the loop are
 *   crossfaded (equal power) into its first 2, so the loop's end runs into its
 *   own start exactly where a card's <audio loop> goes back to it.
 *   NO CLICK WHERE IT LOOPS: a browser's <audio loop> goes back to the start
 *   by seeking. Chrome stops the sound where it stands, a few ms before the
 *   file's end, plays nothing for 8 to 22 ms, and comes back about 10 ms into
 *   the file (measured on 15 Dec 2026). A cut or a start mid-wave clicks. So
 *   the loop's first 15 ms are silent and the next 20 ms fade in, and its
 *   last 25 ms fade out, ending 8 ms before the file does (raised cosine,
 *   both): Chrome stops and starts again on silence, and the loop dips for a
 *   moment instead of clicking.
 *   LEVELLED to about -18 LUFS integrated (EBU R128, two passes of loudnorm,
 *   linear where it can be, true peak at most -1.5 dBTP), soft under a guest's
 *   own sounds and the same level from track to track.
 *   AAC in an .m4a, 44.1 kHz stereo, its index at the front for playing as it
 *   loads, at the bitrate that keeps it near 1.6 MB (96 to 160 kbps).
 *
 * Needs ffmpeg and ffprobe on the PATH. Prints the loop's length, size and
 * measured loudness. A track plays on cards from the next build that finds
 * its file (next.config.ts), so commit the file and deploy.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const LIBRARY = join(ROOT, "lib", "bgm.ts");
const OUT_DIR = join(ROOT, "public", "music", "bgm");

const CROSSFADE_S = 2;
/* The edges, against the browser's cut where it loops: see the header. */
const EDGE_IN_SILENT_S = 0.015;
const EDGE_IN_S = 0.02;
const EDGE_OUT_S = 0.025;
const EDGE_SILENT_S = 0.008;
const MIN_LENGTH_S = 60;
const MAX_LENGTH_S = 120;
const DEFAULT_LENGTH_S = 90;
const TARGET_LUFS = -18;
const TRUE_PEAK = -1.5;
const LOUDNESS_RANGE = 11;
/* About 1.6 MB of audio, whatever the length. */
const TARGET_BITS = 13_000_000;

function fail(message) {
  console.error(`prepare-bgm: ${message}`);
  process.exit(1);
}

function parseArgs(argv) {
  const positional = [];
  const options = {};

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg.startsWith("--")) {
      const value = argv[index + 1];

      if (value === undefined) {
        fail(`${arg} needs a value.`);
      }

      options[arg.slice(2)] = value;
      index += 1;
    } else {
      positional.push(arg);
    }
  }

  return { positional, options };
}

function run(command, args) {
  const result = spawnSync(command, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

  if (result.error !== undefined) {
    fail(`could not run ${command}: ${result.error.message}. Is it installed and on the PATH?`);
  }

  if (result.status !== 0) {
    fail(`${command} failed:\n${(result.stderr ?? "").split("\n").slice(-15).join("\n")}`);
  }

  return result;
}

function seconds(value, name) {
  const number = Number(value);

  if (!Number.isFinite(number) || number < 0) {
    fail(`${name} must be a number of seconds, not "${value}".`);
  }

  return number;
}

/** The library's ids, read from lib/bgm.ts as it stands. */
function libraryIds(source) {
  return [...source.matchAll(/^\s*id: "([a-z0-9-]+)",$/gm)].map((match) => match[1]);
}

/** lib/bgm.ts with this track's `source` line set to the URL. */
function withSource(source, id, url) {
  const start = source.indexOf(`id: "${id}",`);
  /* To the end of this track's entry: one field to a line, closed by "  }," (see lib/bgm.ts). */
  const close = source.indexOf("\n  },", start);
  const end = close === -1 ? source.length : close;
  const block = source.slice(start, end);
  const line = /^(\s*)source: .*,$/m;

  if (!line.test(block)) {
    fail(`could not find the source line of ${id} in lib/bgm.ts.`);
  }

  /* A function, so a "$" in the line is written as it is. */
  return source.slice(0, start) + block.replace(line, (_, indent) => `${indent}source: ${JSON.stringify(url)},`) + source.slice(end);
}

/** The filter that cuts the loop out of the recording: see the header. */
function loopFilter(from, length) {
  const fade = CROSSFADE_S;

  return [
    `[0:a]aformat=sample_rates=44100:channel_layouts=stereo,atrim=start=${from}:duration=${length + fade},asetpts=PTS-STARTPTS[cut]`,
    "[cut]asplit=2[a][b]",
    `[a]atrim=start=${fade},asetpts=PTS-STARTPTS[body]`,
    `[b]atrim=duration=${fade},asetpts=PTS-STARTPTS[head]`,
    `[body][head]acrossfade=d=${fade}:c1=qsin:c2=qsin[joined]`,
    `[joined]afade=t=in:st=${EDGE_IN_SILENT_S}:d=${EDGE_IN_S}:curve=hsin,afade=t=out:st=${(length - EDGE_SILENT_S - EDGE_OUT_S).toFixed(3)}:d=${EDGE_OUT_S}:curve=hsin[loop]`,
  ].join(";");
}

const { positional, options } = parseArgs(process.argv.slice(2));
const [input, id] = positional;

if (input === undefined || id === undefined) {
  fail("usage: node scripts/prepare-bgm.mjs <recording.mp3|.wav> <id> [--source <url>] [--from <s>] [--length <s>]");
}

if (!existsSync(input)) {
  fail(`no file at ${input}.`);
}

const library = readFileSync(LIBRARY, "utf8");
const ids = libraryIds(library);

if (!ids.includes(id)) {
  fail(`"${id}" is not in the library. Its ids are: ${ids.join(", ")}. A new track is added to lib/bgm.ts first.`);
}

const sourceLine = options.source;

if (sourceLine !== undefined && (sourceLine.trim() !== sourceLine || sourceLine.length === 0 || sourceLine.length > 200 || /[\r\n]/.test(sourceLine))) {
  fail(`--source must be one line of 1 to 200 characters (a web address, or where the recording is from), not "${sourceLine}".`);
}

const probe = run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", input]);
const duration = Number(probe.stdout.trim());

if (!Number.isFinite(duration) || duration <= 0) {
  fail(`could not read how long ${input} is.`);
}

const from = seconds(options.from ?? "0", "--from");
const room = duration - from - CROSSFADE_S;
const length = options.length !== undefined ? seconds(options.length, "--length") : Math.min(DEFAULT_LENGTH_S, room);

if (options.length === undefined && room < MIN_LENGTH_S) {
  fail(
    `the recording is ${duration.toFixed(1)} s long: from ${from} s it has room for a loop of ${Math.max(0, room).toFixed(1)} s, and a loop needs at least ${MIN_LENGTH_S} s (and ${CROSSFADE_S} s more for the crossfade).`,
  );
}

if (length < MIN_LENGTH_S || length > MAX_LENGTH_S) {
  fail(`the loop must be ${MIN_LENGTH_S} to ${MAX_LENGTH_S} seconds long; asked for ${length.toFixed(1)}.`);
}

if (length > room + 0.01) {
  fail(
    `the recording is ${duration.toFixed(1)} s long: from ${from} s it has room for a loop of ${Math.max(0, room).toFixed(1)} s (${CROSSFADE_S} s more go into the crossfade).`,
  );
}

const loop = loopFilter(from, length);

/* Pass 1: how loud the loop is. */
const measured = run("ffmpeg", [
  "-hide_banner",
  "-nostats",
  "-i",
  input,
  "-filter_complex",
  `${loop};[loop]loudnorm=I=${TARGET_LUFS}:TP=${TRUE_PEAK}:LRA=${LOUDNESS_RANGE}:print_format=json[out]`,
  "-map",
  "[out]",
  "-f",
  "null",
  "-",
]);
const json = measured.stderr.slice(measured.stderr.lastIndexOf("{"), measured.stderr.lastIndexOf("}") + 1);
let first;

try {
  first = JSON.parse(json);
} catch {
  fail("could not read loudnorm's measurement.");
}

/* Pass 2: levelled with that measurement, and encoded. */
mkdirSync(OUT_DIR, { recursive: true });
const output = join(OUT_DIR, `${id}.m4a`);
const kbps = Math.max(96, Math.min(160, Math.round(TARGET_BITS / length / 1000)));
const normalise = [
  `I=${TARGET_LUFS}`,
  `TP=${TRUE_PEAK}`,
  `LRA=${LOUDNESS_RANGE}`,
  `measured_I=${first.input_i}`,
  `measured_TP=${first.input_tp}`,
  `measured_LRA=${first.input_lra}`,
  `measured_thresh=${first.input_thresh}`,
  `offset=${first.target_offset}`,
  "linear=true",
  "print_format=json",
].join(":");

const encoded = run("ffmpeg", [
  "-hide_banner",
  "-nostats",
  "-y",
  "-i",
  input,
  "-filter_complex",
  `${loop};[loop]loudnorm=${normalise},aresample=44100[out]`,
  "-map",
  "[out]",
  "-map_metadata",
  "-1",
  "-c:a",
  "aac",
  "-b:a",
  `${kbps}k`,
  "-ac",
  "2",
  "-ar",
  "44100",
  "-movflags",
  "+faststart",
  output,
]);
const second = JSON.parse(encoded.stderr.slice(encoded.stderr.lastIndexOf("{"), encoded.stderr.lastIndexOf("}") + 1));

/* What came out: its length, size and loudness, measured again from the file. */
const outDuration = Number(
  run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", output]).stdout.trim(),
);
const check = run("ffmpeg", ["-hide_banner", "-nostats", "-i", output, "-af", "ebur128=peak=true", "-f", "null", "-"]);
const integrated = check.stderr.match(/I:\s+(-?[\d.]+) LUFS/g)?.pop()?.match(/-?[\d.]+/)?.[0] ?? "?";
const size = statSync(output).size;

if (sourceLine !== undefined) {
  writeFileSync(LIBRARY, withSource(library, id, sourceLine));
}

console.log(
  [
    `Wrote ${output.slice(ROOT.length + 1).replaceAll("\\", "/")}`,
    `  loop ${outDuration.toFixed(2)} s (from ${from} s of ${duration.toFixed(1)} s, ${CROSSFADE_S} s crossfade at the seam, ${EDGE_IN_SILENT_S * 1000} + ${EDGE_IN_S * 1000} ms in and ${EDGE_OUT_S * 1000} + ${EDGE_SILENT_S * 1000} ms out at its edges)`,
    `  ${(size / 1024 / 1024).toFixed(2)} MB, AAC ${kbps} kbps, 44.1 kHz stereo`,
    `  loudness ${integrated} LUFS integrated (target ${TARGET_LUFS}; levelled ${second.normalization_type ?? "?"})`,
    sourceLine !== undefined ? `  source written into lib/bgm.ts: ${sourceLine}` : "  source in lib/bgm.ts unchanged (pass --source to set it)",
  ].join("\n"),
);

if (size > 2.5 * 1024 * 1024) {
  console.warn("  larger than expected: check the recording.");
}
